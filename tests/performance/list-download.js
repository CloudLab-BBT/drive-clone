import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate, Trend } from 'k6/metrics';

const origin = 'http://web:8080';
const api = `${origin}/api/v1`;
const contents = 'x'.repeat(4096);
const failures = new Counter('respuestas_inesperadas');
const errors = new Rate('errores_inesperados');
const listing = new Trend('listado_ms', true);
const download = new Trend('descarga_ms', true);

export const options = {
  setupTimeout: '2m',
  scenarios: {
    exploracion: { executor: 'constant-vus', vus: 5, duration: '15s', gracefulStop: '0s' },
    aceptacion: {
      executor: 'constant-vus',
      vus: 5,
      startTime: '18s',
      duration: '2m',
      gracefulStop: '2s',
    },
  },
  thresholds: {
    'http_req_duration{scenario:exploracion}': ['p(95)>=0'],
    'http_req_duration{scenario:aceptacion}': ['p(95)<1000'],
    'listado_ms{scenario:aceptacion}': ['p(95)<1000'],
    'descarga_ms{scenario:aceptacion}': ['p(95)<1000'],
    'errores_inesperados{scenario:aceptacion}': ['rate==0'],
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'max', 'count'],
  discardResponseBodies: true,
};

function checked(response, expected) {
  if (response.status !== expected) throw new Error(`Preparación fallida: HTTP ${response.status}`);
  return response;
}

function csrf(jar) {
  return checked(http.get(`${api}/auth/csrf`, { jar, responseType: 'text' }), 200).json(
    'csrfToken',
  );
}

function headers(token) {
  return { Origin: origin, 'x-csrf-token': token, 'Content-Type': 'application/json' };
}

function prepare(index) {
  const jar = new http.CookieJar();
  const username = `rendimiento_${index}`;
  const registerHeaders = headers(csrf(jar));
  const { user } = checked(
    http.post(
      `${api}/auth/register`,
      JSON.stringify({ username, password: `Prueba aislada de rendimiento ${index}` }),
      { jar, headers: registerHeaders, responseType: 'text' },
    ),
    201,
  ).json();
  const authHeaders = headers(csrf(jar));
  const name = `muestra-${index}.txt`;
  const { upload } = checked(
    http.post(
      `${api}/uploads`,
      JSON.stringify({ parentId: user.rootId, name, size: contents.length }),
      { jar, headers: authHeaders, responseType: 'text' },
    ),
    201,
  ).json();
  checked(
    http.put(
      `${api}/uploads/${upload.id}/content`,
      { file: http.file(contents, name, 'text/plain') },
      { jar, headers: { Origin: origin, 'x-csrf-token': authHeaders['x-csrf-token'] } },
    ),
    202,
  );
  for (let attempt = 0; attempt < 25; attempt++) {
    const status = checked(
      http.get(`${api}/uploads/${upload.id}`, {
        jar,
        responseType: 'text',
        tags: { name: 'preparacion' },
      }),
      200,
    ).json('upload.status');
    if (status === 'COMPLETED') {
      return {
        rootId: user.rootId,
        resourceId: upload.resourceId,
        cookies: jar.cookiesForURL(api),
      };
    }
    if (status === 'FAILED') throw new Error('El trabajador no pudo preparar el archivo');
    sleep(1);
  }
  throw new Error('La carga de prueba no terminó a tiempo');
}

export function setup() {
  return Array.from({ length: 5 }, (_value, index) => prepare(index));
}

export default function (accounts) {
  const account = accounts[(exec.vu.idInTest - 1) % accounts.length];
  const cookies = Object.fromEntries(
    Object.entries(account.cookies).map(([key, values]) => [
      key,
      { value: values[0], replace: true },
    ]),
  );
  const list = http.get(`${api}/folders/${account.rootId}/children`, {
    cookies,
    tags: { name: 'listar' },
    responseType: 'text',
  });
  const file = http.get(`${api}/files/${account.resourceId}/download`, {
    cookies,
    tags: { name: 'descargar' },
    responseType: 'text',
  });
  const listOk = check(list, {
    'listado autorizado con su archivo': (response) =>
      response.status === 200 &&
      response.json('items').some((item) => item.id === account.resourceId),
  });
  const fileOk = check(file, {
    'descarga autorizada con bytes idénticos': (response) =>
      response.status === 200 && response.body === contents,
  });
  listing.add(list.timings.duration);
  download.add(file.timings.duration);
  if (!listOk) failures.add(1, { operacion: 'listado', codigo: String(list.status) });
  if (!fileOk) failures.add(1, { operacion: 'descarga', codigo: String(file.status) });
  if ((!listOk || !fileOk) && exec.vu.iterationInScenario % 20 === 0) {
    console.warn(`Respuesta inesperada: listado HTTP ${list.status}, descarga HTTP ${file.status}`);
  }
  errors.add(!listOk || !fileOk);
  sleep(1.35);
}
