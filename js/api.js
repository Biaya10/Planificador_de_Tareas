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

async function request(url, options = {}) {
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
  module.exports = { TaskApi, ApiError, toApi, fromApi };
}
