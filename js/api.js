// api.js: todas las llamadas al backend (Spring Boot) están aquí.
// Si cambia la URL del backend, solo se cambia en este archivo.
const API_URL = "https://planificador-de-tareas-backend-fde7d.containers.snapdeploy.app/api/tasks";

// El frontend usa los estados en español y el backend en inglés (enum TaskStatus)
const STATUS_TO_API = {
  "POR HACER": "PENDING",
  "EN PROCESO": "IN_PROGRESS",
  REVISIÓN: "IN_REVIEW",
  HECHO: "DONE",
};

const STATUS_FROM_API = {
  PENDING: "POR HACER",
  IN_PROGRESS: "EN PROCESO",
  IN_REVIEW: "REVISIÓN",
  DONE: "HECHO",
};

// Convierte una tarea del frontend al JSON que espera el backend
function toApi(task) {
  return {
    name: task.nombre,
    description: task.descripcion,
    assignedTo: task.asignadoA,
    dueDate: task.fechaDeEntrega, // "2026-12-05", el mismo formato del <input type="date">
    status: STATUS_TO_API[task.estado],
  };
}

// Convierte el JSON del backend a una tarea del frontend (con el id que generó MySQL)
function fromApi(data) {
  return {
    id: data.id,
    nombre: data.name,
    descripcion: data.description || "",
    asignadoA: data.assignedTo,
    fechaDeEntrega: data.dueDate,
    estado: STATUS_FROM_API[data.status],
  };
}

// Error propio para saber qué pasó: status = 400, 404, 500... o 0 si el servidor no respondió
class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors; // { name: "El nombre es obligatorio", ... } cuando es un 400
  }
}

async function requestOnce(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch (e) {
    // fetch solo lanza error cuando no hubo respuesta (backend apagado, CORS, sin red)
    throw new ApiError(
      "No se pudo conectar con el servidor. ¿Está encendido el backend?",
      0,
    );
  }

  if (!response.ok) {
    // fetch NO lanza error con 400 o 404: hay que revisar response.ok a mano
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.message || "Error inesperado", response.status, body.errors);
  }

  // 204 (eliminar) no trae body
  return response.status === 204 ? null : response.json();
}

// ---- Despertar el backend ----
// El backend está en el plan gratis de SnapDeploy: si nadie lo usa por 15 minutos se duerme
// y tarda alrededor de un minuto en volver. Mientras duerme, fetch falla (status 0) o responde 503.
// En ese caso se le pide a SnapDeploy que lo despierte y se reintenta cada pocos segundos.
function wakeUrlFor(apiUrl) {
  const host = new URL(apiUrl).hostname;
  if (!host.endsWith(".containers.snapdeploy.app")) {
    return null; // backend local: no hay nada que despertar
  }
  const subdomain = host.split(".")[0];
  return `https://snapdeploy.dev/api/public/wake/${subdomain}`;
}

const WAKE = {
  url: wakeUrlFor(API_URL),
  retryDelayMs: 5000, // espera entre reintentos
  maxWaitMs: 120000, // se rinde después de 2 minutos
  onWaking: null, // app.js pone aquí qué mostrar mientras despierta
  onAwake: null, // y qué hacer cuando termina
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Sin respuesta (0) o 502/503/504 = el servidor está dormido o arrancando
function isAsleep(error) {
  return error.status === 0 || [502, 503, 504].includes(error.status);
}

async function request(url, options = {}) {
  try {
    return await requestOnce(url, options);
  } catch (error) {
    if (!WAKE.url || !isAsleep(error)) {
      throw error; // un 400 o 404 es una respuesta real: no se reintenta
    }
  }

  if (WAKE.onWaking) WAKE.onWaking();
  try {
    // Pide a SnapDeploy que encienda el contenedor (si falla, igual se reintenta)
    await fetch(WAKE.url, { method: "POST" }).catch(() => null);

    const deadline = Date.now() + WAKE.maxWaitMs;
    while (Date.now() < deadline) {
      await sleep(WAKE.retryDelayMs);
      try {
        return await requestOnce(url, options);
      } catch (error) {
        if (!isAsleep(error)) throw error;
      }
    }
    throw new ApiError(
      "El servidor está tardando en despertar. Espera un minuto y recarga la página.",
      0,
    );
  } finally {
    if (WAKE.onAwake) WAKE.onAwake();
  }
}

const TaskApi = {
  // GET /api/tasks
  async getAll() {
    const list = await request(API_URL);
    return list.map(fromApi);
  },
  // POST /api/tasks -> devuelve la tarea creada con su id
  async create(task) {
    const created = await request(API_URL, {
      method: "POST",
      body: JSON.stringify(toApi(task)),
    });
    return fromApi(created);
  },
  // PUT /api/tasks/{id} -> devuelve la tarea actualizada
  async update(id, task) {
    const updated = await request(`${API_URL}/${id}`, {
      method: "PUT",
      body: JSON.stringify(toApi(task)),
    });
    return fromApi(updated);
  },
  // DELETE /api/tasks/{id}
  remove(id) {
    return request(`${API_URL}/${id}`, { method: "DELETE" });
  },
};

// Exporta para las pruebas con Jest. En el navegador "module" no existe.
if (typeof module !== "undefined") {
  module.exports = { TaskApi, ApiError, toApi, fromApi, WAKE, wakeUrlFor };
}
