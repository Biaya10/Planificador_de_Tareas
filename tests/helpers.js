// Utilidades compartidas por las pruebas.
// En las pruebas no hay un backend de verdad: "fakeFetch" hace el papel de la API de Spring Boot,
// con una base de datos en memoria y los mismos códigos de estado (200, 201, 204, 400 y 404).
const fs = require("fs");
const path = require("path");

// Tareas con las que arranca el backend falso, en el formato JSON de la API (en inglés)
const SEED_TASKS = [
  { id: 1, name: "Diseñar wireframes", description: "Dibujar los wireframes del formulario y de la lista de tareas.", assignedTo: "Amanda Chindoy", dueDate: "2026-11-02", status: "DONE" },
  { id: 2, name: "Maquetar con Bootstrap", description: "Implementar el formulario y las tarjetas usando clases de Bootstrap.", assignedTo: "Amanda Chindoy", dueDate: "2026-11-05", status: "IN_PROGRESS" },
  { id: 3, name: "Validar el formulario", description: "Validar todos los campos con JavaScript y mostrar mensajes de error.", assignedTo: "Carlos Pérez", dueDate: "2026-11-08", status: "IN_REVIEW" },
  { id: 4, name: "Escribir el README", description: "Documentar cómo ejecutar y usar el planificador de tareas.", assignedTo: "Laura Gómez", dueDate: "2026-11-10", status: "PENDING" },
  { id: 5, name: "Preparar la demo", description: "Ensayar la presentación del proyecto para la reflexión del sprint.", assignedTo: "Juan Torres", dueDate: "2026-11-12", status: "PENDING" },
];

const VALID_STATUS = ["PENDING", "IN_PROGRESS", "IN_REVIEW", "DONE"];

// Estado del backend falso: sus tareas, el próximo id (como AUTO_INCREMENT) y si está "apagado"
let server;

function resetServer() {
  server = {
    tasks: SEED_TASKS.map((task) => ({ ...task })),
    nextId: 6,
    down: false,
  };
}

function getServer() {
  return server;
}

// Mismas validaciones que @NotBlank / @NotNull en la entidad Task del backend
function validate(body) {
  const errors = {};
  if (!body.name || !body.name.trim()) errors.name = "El nombre es obligatorio";
  if (!body.assignedTo || !body.assignedTo.trim()) errors.assignedTo = "El responsable es obligatorio";
  if (!body.dueDate) errors.dueDate = "La fecha de entrega es obligatoria";
  return errors;
}

// fetch falso: recibe la misma URL y opciones que el fetch real y responde como el backend
async function fakeFetch(url, options = {}) {
  if (server.down) {
    throw new TypeError("Failed to fetch"); // así falla fetch cuando el servidor no responde
  }

  const reply = (status, data) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  });

  const method = options.method || "GET";
  const match = url.match(/\/api\/tasks(?:\/(\d+))?$/);
  const id = match && match[1] ? Number(match[1]) : null;
  const body = options.body ? JSON.parse(options.body) : {};
  const notFound = () => reply(404, { status: 404, message: `No existe una tarea con id: ${id}` });
  const task = server.tasks.find((t) => t.id === id);

  if (body.status && !VALID_STATUS.includes(body.status)) {
    return reply(400, { status: 400, message: "El cuerpo de la petición no es válido" });
  }
  const errors = validate(body);
  const invalid = Object.keys(errors).length > 0;

  if (method === "GET" && id === null) return reply(200, server.tasks.map((t) => ({ ...t })));
  if (method === "GET") return task ? reply(200, { ...task }) : notFound();

  if (method === "POST") {
    if (invalid) return reply(400, { status: 400, message: "Datos inválidos", errors });
    const created = { ...body, id: server.nextId++, status: body.status || "PENDING" };
    server.tasks.push(created);
    return reply(201, { ...created });
  }

  if (method === "PUT") {
    if (!task) return notFound();
    if (invalid) return reply(400, { status: 400, message: "Datos inválidos", errors });
    Object.assign(task, body, { id });
    return reply(200, { ...task });
  }

  if (method === "DELETE") {
    if (!task) return notFound();
    server.tasks = server.tasks.filter((t) => t.id !== id);
    return reply(204, null);
  }

  return reply(405, {});
}

// Espera a que terminen las llamadas pendientes a la API
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// Carga la aplicación en un "navegador" limpio (jsdom):
// 1. Pone el HTML real de index.html en el document.
// 2. Reinicia el backend falso (salvo keepServer: true, que simula recargar la página con los mismos datos).
// 3. Importa js/api.js y js/app.js desde cero y espera a que cargue la lista (GET /api/tasks).
async function loadApp({ keepServer = false } = {}) {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const body = new DOMParser().parseFromString(html, "text/html").body;
  document.body.innerHTML = body.innerHTML;

  if (!keepServer || !server) {
    resetServer();
  }
  global.fetch = fakeFetch;

  jest.resetModules();
  // en el navegador TaskApi es global porque api.js se carga antes que app.js
  const api = require("../js/api.js");
  global.TaskApi = api.TaskApi;
  // En las pruebas no se espera a que "despierte" el servidor: falla de inmediato como antes
  api.WAKE.url = null;
  global.WAKE = api.WAKE;
  const app = require("../js/app.js");
  await flush();
  return app;
}

// Crea una tarea válida (cumple las reglas de validación del formulario).
function makeTask(Task, overrides = {}) {
  const data = {
    id: null,
    nombre: "Estudiar para el parcial",
    descripcion: "Repasar todos los temas del sprint tres",
    asignadoA: "Amanda Chindoy",
    fechaDeEntrega: "2026-12-01",
    estado: "POR HACER",
    ...overrides,
  };
  const task = new Task(
    data.nombre,
    data.descripcion,
    data.asignadoA,
    data.fechaDeEntrega,
    data.estado,
  );
  task.id = data.id;
  return task;
}

module.exports = { loadApp, makeTask, getServer, flush };
