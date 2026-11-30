// Color del badge según el estado
const STATUS_COLORS = {
  "POR HACER": "status-por-hacer",
  "EN PROCESO": "status-en-proceso",
  REVISIÓN: "status-revision",
  HECHO: "status-hecho",
};

// Id del contador de cada estado en el resumen de arriba (están en index.html)
const SUMMARY_IDS = {
  "POR HACER": "count-por-hacer",
  "EN PROCESO": "count-en-proceso",
  REVISIÓN: "count-revision",
  HECHO: "count-hecho",
};

// Convierte "2026-11-02" en "02/11/2026" solo para mostrarlo
function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

// Devuelve las iniciales de un nombre: "Amanda Chindoy" -> "AC"
function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// Task: representa una tarea con sus datos (el id lo asigna TaskManager)
class Task {
  constructor(nombre, descripcion, asignadoA, fechaDeEntrega, estado) {
    this.id = null;
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.asignadoA = asignadoA;
    this.fechaDeEntrega = fechaDeEntrega;
    this.estado = estado;
  }
}

// TaskManager: guarda en memoria la lista de tareas que trae el backend,
// las modifica y las dibuja en pantalla (render). Los datos se guardan en MySQL a través de la API (api.js)
class TaskManager {
  constructor() {
    this.tasks = []; // array donde viven las tareas (copia de lo que hay en el backend)
    this.filter = ""; // estado elegido en el filtro ("" = todas)
  }

  // Devuelve todas las tareas
  getAllTasks() {
    return this.tasks;
  }

  //devuelve solo tareas con estado indicado
  getTasksWithStatus(status) {
    return this.tasks.filter((task) => task.estado === status);
  }

  // Agrega al array una tarea que ya trae el id que le asignó MySQL
  addTask(task) {
    this.tasks.push(task);
    return task;
  }

  // Reemplaza todas las tareas (se usa al cargar la lista desde el backend)
  setTasks(tasks) {
    this.tasks = tasks;
  }

  // Cambia el estado que se muestra en la lista ("" = todas)
  setFilter(status) {
    this.filter = status;
  }

  // Tareas que se ven en la lista según el filtro.
  // El resumen de arriba siempre cuenta todas, por eso el filtro solo afecta a la lista
  getVisibleTasks() {
    return this.filter === "" ? this.tasks : this.getTasksWithStatus(this.filter);
  }

  //quitar del array la tarea con ID
  deleteTask(taskId) {
    this.tasks = this.tasks.filter((task) => task.id !== taskId);
  }

  // Cambia solo el estado de una tarea (lo usa el botón "Completar")
  updateTask(taskId, status) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (task) {
      task.estado = status;
    }
  }

  // Edita todos los campos de una tarea (lo usa el formulario en modo "Actualizar").
  // "data" es un objeto con: nombre, descripcion, asignadoA, fechaDeEntrega y estado
  editTask(taskId, data) {
    const task = this.getTaskById(taskId);
    if (task) {
      task.nombre = data.nombre;
      task.descripcion = data.descripcion;
      task.asignadoA = data.asignadoA;
      task.fechaDeEntrega = data.fechaDeEntrega;
      task.estado = data.estado;
    }
  }

  //Cambia la persona asignada
  assignTask(taskId, assignee) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (task) {
      task.asignadoA = assignee;
    }
  }

  // Busca una tarea por su id y la devuelve (o undefined si no existe)
  getTaskById(taskId) {
    return this.tasks.find((task) => task.id === taskId);
  }

  // Crea la tarjeta de una tarea: recibe la tarea y devuelve el elemento HTML
  createTaskCard(task) {
    const col = document.createElement("div");
    col.className = "col-md-6";
    col.id = `task-${task.id}`;
    col.dataset.taskId = task.id; // guarda el id en el HTML (data-task-id) para saber de qué tarea es la tarjeta

    const card = document.createElement("div");
    card.className = "task-card card h-100";
    card.dataset.status = task.estado; // el CSS colorea la franja según el estado

    const body = document.createElement("div");
    body.className = "card-body";

    // Etiqueta del estado (pill de color)
    const status = document.createElement("span");
    status.className = `task-badge badge ${STATUS_COLORS[task.estado] || "status-por-hacer"}`;
    status.textContent = task.estado;

    const top = document.createElement("div");
    top.className = "task-top";
    top.append(status);

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = task.nombre;

    const description = document.createElement("p");
    description.className = "card-text";
    description.textContent = task.descripcion;

    // Persona asignada: círculo con iniciales + nombre
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.textContent = getInitials(task.asignadoA);

    const assigneeName = document.createElement("span");
    assigneeName.textContent = task.asignadoA;

    const assignee = document.createElement("span");
    assignee.className = "task-meta-item";
    assignee.append(avatar, assigneeName);

    // Fecha de entrega: ícono de calendario + fecha
    const calendarIcon = document.createElement("i");
    calendarIcon.className = "bi bi-calendar-event";

    const dueDate = document.createElement("span");
    dueDate.className = "task-meta-item";
    dueDate.append(calendarIcon, formatDate(task.fechaDeEntrega));

    const meta = document.createElement("div");
    meta.className = "task-meta";
    meta.append(assignee, dueDate);

    // Botón "Completar": la clase done-button sirve para detectarlo al hacer clic
    const doneButton = document.createElement("button");
    doneButton.type = "button";
    doneButton.className = "btn btn-complete done-button";
    const doneIcon = document.createElement("i");
    doneIcon.className = "bi bi-check2";
    doneButton.append(doneIcon, "Completar");

    // Botón "Eliminar"
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn btn-delete";
    const deleteIcon = document.createElement("i");
    deleteIcon.className = "bi bi-trash3";
    deleteButton.append(deleteIcon, "Eliminar");

    // Al hacer clic en "Eliminar": primero se borra en el backend
    // y solo si responde bien se quita de la pantalla
    deleteButton.addEventListener("click", async () => {
      try {
        await TaskApi.remove(task.id); // 1. DELETE /api/tasks/{id}
        this.deleteTask(task.id); // 2. la quita del array
        col.remove(); // 3. quita la tarjeta del DOM
        this.updateSummary(); // 4. actualiza los contadores del resumen
      } catch (error) {
        showApiError(error);
      }
    });

    // Zona de botones: "Completar" solo aparece si la tarea todavía no está en HECHO
    const actions = document.createElement("div");
    actions.className = "task-actions";
    if (task.estado !== "HECHO") {
      actions.append(doneButton);
    }
    actions.append(deleteButton);

    body.append(top, title, description, meta, actions);
    card.append(body);
    col.append(card);
    return col; // devuelve la tarjeta creada
  }

  // Redibuja toda la lista: limpia el contenedor y crea una tarjeta por cada tarea
  render() {
    const container = document.getElementById("task-container");
    container.innerHTML = "";
    const visibleTasks = this.getVisibleTasks();
    visibleTasks.forEach((task) => {
      container.append(this.createTaskCard(task));
    });

    // Hay tareas, pero ninguna con el estado filtrado
    if (visibleTasks.length === 0 && this.tasks.length > 0) {
      const message = document.createElement("p");
      message.id = "filter-empty";
      message.className = "section-hint";
      message.textContent = `No hay tareas en estado ${this.filter}.`;
      container.append(message);
    }
    this.updateSummary();
  }

  // Actualiza los contadores del resumen y muestra el mensaje de "sin tareas" si la lista está vacía
  updateSummary() {
    const total = document.getElementById("count-total");
    if (total) {
      total.textContent = this.tasks.length;
    }

    Object.entries(SUMMARY_IDS).forEach(([status, id]) => {
      const counter = document.getElementById(id);
      if (counter) {
        counter.textContent = this.getTasksWithStatus(status).length;
      }
    });

    const emptyState = document.getElementById("empty-state");
    if (emptyState) {
      emptyState.classList.toggle("d-none", this.tasks.length > 0);
    }
  }
}

// Instancia que usa toda la página
const taskManager = new TaskManager();

// Al abrir la página se piden las tareas al backend (GET /api/tasks) y se dibujan.
// Si el backend está apagado, se muestra el error en vez de dejar la página en blanco
async function loadTasks() {
  try {
    const tasks = await TaskApi.getAll();
    taskManager.setTasks(tasks);
  } catch (error) {
    showApiError(error);
  }
  taskManager.render();
}

// Muestra los mensajes de error del formulario en el div de errores
function showErrors(errors) {
  const errorBox = document.getElementById("form-errors");
  errorBox.innerHTML = errors.map((e) => `<div>${e}</div>`).join("");
  errorBox.classList.remove("d-none");
}

// Oculta y vacía el div de errores
function clearErrors() {
  const errorBox = document.getElementById("form-errors");
  errorBox.innerHTML = "";
  errorBox.classList.add("d-none");
}

// Muestra un error que vino del backend:
// - si es un 400 con errores por campo, muestra cada mensaje del servidor
// - si no (404, 500 o backend apagado), muestra el mensaje general
function showApiError(error) {
  const fieldMessages = Object.values(error.errors || {});
  showErrors(fieldMessages.length > 0 ? fieldMessages : [error.message]);
}

// Valida los campos del formulario.
// Devuelve true si todo es válido, false si hay algún error (y lo muestra)
function validateTaskForm() {
  const name = document.getElementById("task-name").value.trim(); //trim quita espacios
  const description = document.getElementById("task-description").value.trim();
  const assignee = document.getElementById("task-assignee").value.trim();
  const dueDate = document.getElementById("task-due-date").value;
  const status = document.getElementById("task-status").value;

  const errors = [];

  if (name.length <= 8) {
    errors.push(
      "El nombre no puede estar vacío y debe tener más de 8 caracteres.",
    );
  }

  if (description.length <= 15) {
    errors.push(
      "La descripción no puede estar vacía y debe tener más de 15 caracteres.",
    );
  }

  if (assignee.length <= 8) {
    errors.push(
      "El campo 'Asignado a' no puede estar vacío y debe tener más de 8 caracteres.",
    );
  }

  if (dueDate === "") {
    errors.push("La fecha de entrega es obligatoria.");
  }

  if (status === "") {
    errors.push("Debes seleccionar un estado.");
  }

  if (errors.length > 0) {
    showErrors(errors);
    return false;
  }

  clearErrors();
  return true;
}

// ---- Formulario: guardar una tarea nueva o actualizar una existente ----

const taskForm = document.getElementById("task-form");
const submitButton = document.getElementById("task-submit");

// Recuerda en qué modo está el formulario:
// null = modo "Guardar" (tarea nueva); un número = modo "Actualizar" (id de la tarea editada)
let editingTaskId = null;

// Vuelve al modo "Guardar" y limpia el formulario
function resetFormMode() {
  editingTaskId = null;
  submitButton.textContent = "Guardar";
  taskForm.reset();
}

// Al enviar el formulario
taskForm.addEventListener("submit", async (event) => {
  event.preventDefault(); // evita que la página se recargue

  if (!validateTaskForm()) {
    return; // si falla, no se envía nada al backend
  }

  // Leer los valores de los campos
  const data = {
    nombre: document.getElementById("task-name").value.trim(),
    descripcion: document.getElementById("task-description").value.trim(),
    asignadoA: document.getElementById("task-assignee").value.trim(),
    fechaDeEntrega: document.getElementById("task-due-date").value,
    estado: document.getElementById("task-status").value,
  };

  // Se desactiva el botón mientras el backend responde, para no enviar la tarea dos veces
  submitButton.disabled = true;
  try {
    if (editingTaskId === null) {
      // Modo guardar: POST /api/tasks. Se usa la tarea que devuelve el backend porque trae el id real
      const created = await TaskApi.create(data);
      taskManager.addTask(created);
    } else {
      // Modo actualizar: PUT /api/tasks/{id}
      const updated = await TaskApi.update(editingTaskId, data);
      taskManager.editTask(editingTaskId, updated);
      editingTaskId = null; // vuelve al modo "Guardar"
      submitButton.textContent = "Guardar";
    }

    // La pantalla se actualiza solo después de que el backend respondió bien
    taskManager.render(); // redibuja la lista
    taskForm.reset(); // limpia el formulario
    clearErrors();
  } catch (error) {
    showApiError(error); // el formulario conserva lo escrito para poder corregirlo
  } finally {
    submitButton.disabled = false;
  }
});

// ---- Lista de tareas: un solo listener para todos los clics (delegación de eventos) ----
// event.target es el elemento donde se hizo clic; con closest() se sube por el DOM
// hasta la tarjeta que tiene el atributo data-task-id
const taskList = document.querySelector("#task-container");

taskList.addEventListener("click", async (event) => {
  // 1. Botón "Completar": cambia el estado de la tarea a HECHO.
  // Se usa closest() porque el clic puede caer en el ícono que está dentro del botón
  const doneButton = event.target.closest(".done-button");
  if (doneButton) {
    const taskElement = doneButton.closest("[data-task-id]");
    const taskId = Number(taskElement.dataset.taskId); // el dataset es texto, se pasa a número
    const task = taskManager.getTaskById(taskId);
    try {
      // PUT /api/tasks/{id} con la misma tarea, pero en estado HECHO
      const updated = await TaskApi.update(taskId, { ...task, estado: "HECHO" });
      taskManager.editTask(taskId, updated);
      taskManager.render();

      // Si esa tarea estaba cargada en el formulario, se actualiza también su estado ahí
      if (taskId === editingTaskId) {
        document.getElementById("task-status").value = "HECHO";
      }
    } catch (error) {
      showApiError(error);
    }
    return;
  }

  // 2. Otros botones ("Eliminar" tiene su propio listener): no se carga el formulario
  if (event.target.closest("button")) {
    // Si se eliminó la tarea que se estaba editando, se sale del modo "Actualizar"
    const taskElement = event.target.closest("[data-task-id]");
    if (taskElement && Number(taskElement.dataset.taskId) === editingTaskId) {
      resetFormMode();
    }
    return;
  }

  // 3. Clic en la tarjeta: se cargan sus datos en el formulario y se pasa al modo "Actualizar"
  const taskElement = event.target.closest("[data-task-id]");
  if (!taskElement) return; // clic fuera de una tarjeta

  const task = taskManager.getTaskById(Number(taskElement.dataset.taskId));
  document.getElementById("task-name").value = task.nombre;
  document.getElementById("task-description").value = task.descripcion;
  document.getElementById("task-assignee").value = task.asignadoA;
  document.getElementById("task-due-date").value = task.fechaDeEntrega;
  document.getElementById("task-status").value = task.estado;

  editingTaskId = task.id;
  submitButton.textContent = "Actualizar";
});

// ---- Filtro por estado ----
const statusFilter = document.getElementById("status-filter");
if (statusFilter) {
  statusFilter.addEventListener("change", () => {
    taskManager.setFilter(statusFilter.value);
    taskManager.render();
  });
}

// ---- Aviso mientras el backend se despierta (ver WAKE en api.js) ----
const wakeBanner = document.getElementById("wake-banner");
if (typeof WAKE !== "undefined" && wakeBanner) {
  WAKE.onWaking = () => wakeBanner.classList.remove("d-none");
  WAKE.onAwake = () => wakeBanner.classList.add("d-none");
}

// Carga las tareas del backend al abrir la página
loadTasks();

// Exporta las clases para las pruebas con Jest.
// En el navegador "module" no existe, por eso este bloque no hace nada allí.
if (typeof module !== "undefined") {
  module.exports = { Task, TaskManager, taskManager };
}
