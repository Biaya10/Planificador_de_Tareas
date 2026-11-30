// Pruebas de la interfaz: lista HTML (#task-container) y formulario.
// La página habla con un backend falso (ver helpers.js) que arranca con 5 tareas:
// 1 HECHO, 1 EN PROCESO, 1 REVISIÓN y 2 POR HACER.
const { loadApp, getServer, flush } = require("./helpers");

// Devuelve la tarjeta (col) cuyo título es el indicado.
function findCard(title) {
  return [...document.querySelectorAll("#task-container [data-task-id]")].find(
    (col) => col.querySelector(".card-title").textContent === title,
  );
}

// Rellena el formulario con datos válidos, lo envía y espera la respuesta del backend.
async function submitForm(name) {
  document.getElementById("task-name").value = name;
  document.getElementById("task-description").value = "Descripción de prueba bastante larga";
  document.getElementById("task-assignee").value = "Amanda Chindoy";
  document.getElementById("task-due-date").value = "2026-12-01";
  document.getElementById("task-status").value = "POR HACER";

  document
    .getElementById("task-form")
    .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await flush();
}

// Hace clic en un elemento y espera la respuesta del backend.
async function clickAndWait(element) {
  element.click();
  await flush();
}

function cardTitles() {
  return [...document.querySelectorAll("#task-container .card-title")].map(
    (title) => title.textContent,
  );
}

const counter = (id) => document.getElementById(id).textContent;
const errorBox = () => document.getElementById("form-errors");
const serverTask = (name) => getServer().tasks.find((task) => task.name === name);

beforeEach(async () => {
  await loadApp();
});

describe("UI: cargar las tareas desde el backend", () => {
  test("al abrir la página se muestran las tareas que devuelve GET /api/tasks", () => {
    expect(cardTitles()).toHaveLength(5);
    expect(cardTitles()).toContain("Diseñar wireframes");
  });

  test("los estados del backend se muestran en español", () => {
    expect(findCard("Diseñar wireframes").querySelector(".badge").textContent).toBe("HECHO");
    expect(findCard("Validar el formulario").querySelector(".badge").textContent).toBe("REVISIÓN");
  });

  test("si el backend está apagado, se muestra un mensaje en vez de una página rota", async () => {
    getServer().down = true;
    await loadApp({ keepServer: true });

    expect(errorBox().classList.contains("d-none")).toBe(false);
    expect(errorBox().textContent).toContain("No se pudo conectar con el servidor");
    expect(cardTitles()).toHaveLength(0);
  });
});

describe("UI: agregar una tarea", () => {
  test("al agregar una tarea, aparece en la lista HTML con el id que le dio el backend", async () => {
    await submitForm("Tarea nueva de prueba");

    expect(cardTitles()).toContain("Tarea nueva de prueba");
    expect(findCard("Tarea nueva de prueba").dataset.taskId).toBe("6");
  });

  test("la tarea se guarda en el backend con el estado en inglés", async () => {
    await submitForm("Tarea guardada en el backend");

    expect(serverTask("Tarea guardada en el backend")).toMatchObject({
      assignedTo: "Amanda Chindoy",
      dueDate: "2026-12-01",
      status: "PENDING",
    });
  });

  test("después de guardar, el formulario queda vacío", async () => {
    await submitForm("Tarea para limpiar formulario");

    expect(document.getElementById("task-name").value).toBe("");
  });

  test("con datos inválidos no se agrega ninguna tarjeta ni se llama al backend", async () => {
    await submitForm("corto"); // el nombre debe tener más de 8 caracteres

    expect(cardTitles()).toHaveLength(5);
    expect(getServer().tasks).toHaveLength(5);
    expect(errorBox().classList.contains("d-none")).toBe(false);
  });

  test("si el backend está apagado al guardar, no aparece la tarjeta y se conserva lo escrito", async () => {
    getServer().down = true;

    await submitForm("Tarea sin servidor");

    expect(cardTitles()).not.toContain("Tarea sin servidor");
    expect(document.getElementById("task-name").value).toBe("Tarea sin servidor");
    expect(errorBox().textContent).toContain("No se pudo conectar con el servidor");
    expect(document.getElementById("task-submit").disabled).toBe(false);
  });
});

describe("UI: eliminar una tarea", () => {
  test("al eliminar una tarea, desaparece de la lista HTML y del backend", async () => {
    await submitForm("Tarea para eliminar");

    await clickAndWait(findCard("Tarea para eliminar").querySelector(".btn-delete"));

    expect(cardTitles()).not.toContain("Tarea para eliminar");
    expect(serverTask("Tarea para eliminar")).toBeUndefined();
  });

  test("si la tarea ya no existe en el backend (404), se muestra el mensaje y la tarjeta se queda", async () => {
    getServer().tasks = getServer().tasks.filter((task) => task.id !== 5); // la borra "otra persona"

    await clickAndWait(findCard("Preparar la demo").querySelector(".btn-delete"));

    expect(errorBox().textContent).toContain("No existe una tarea con id: 5");
    expect(cardTitles()).toContain("Preparar la demo");
  });
});

describe("UI: completar una tarea", () => {
  test("al hacer clic en 'Completar', la tarea pasa a HECHO en la página y en el backend", async () => {
    await submitForm("Tarea por completar");

    await clickAndWait(findCard("Tarea por completar").querySelector(".done-button"));

    const updated = findCard("Tarea por completar");
    expect(updated.querySelector(".badge").textContent).toBe("HECHO");
    expect(updated.querySelector(".done-button")).toBeNull();
    expect(serverTask("Tarea por completar").status).toBe("DONE");
  });

  test("hacer clic en el ícono del botón 'Completar' también completa la tarea", async () => {
    await submitForm("Tarea con clic en ícono");

    await clickAndWait(findCard("Tarea con clic en ícono").querySelector(".done-button i"));

    expect(counter("count-hecho")).toBe("2");
  });
});

describe("UI: resumen y mensaje de lista vacía", () => {
  test("el resumen cuenta las tareas por estado", () => {
    expect(counter("count-total")).toBe("5");
    expect(counter("count-hecho")).toBe("1");
    expect(counter("count-en-proceso")).toBe("1");
    expect(counter("count-revision")).toBe("1");
    expect(counter("count-por-hacer")).toBe("2");
  });

  test("el resumen se actualiza al agregar y al eliminar", async () => {
    await submitForm("Tarea para el resumen");
    expect(counter("count-total")).toBe("6");
    expect(counter("count-por-hacer")).toBe("3");

    await clickAndWait(findCard("Tarea para el resumen").querySelector(".btn-delete"));

    expect(counter("count-total")).toBe("5");
    expect(counter("count-por-hacer")).toBe("2");
  });

  test("el mensaje de lista vacía aparece solo cuando no hay tareas", async () => {
    const emptyState = document.getElementById("empty-state");
    expect(emptyState.classList.contains("d-none")).toBe(true);

    document.querySelectorAll("#task-container .btn-delete").forEach((button) => button.click());
    await flush();

    expect(emptyState.classList.contains("d-none")).toBe(false);
    expect(getServer().tasks).toHaveLength(0);
  });
});

describe("UI: editar una tarea con el formulario", () => {
  const submitButton = () => document.getElementById("task-submit");

  test("al hacer clic en una tarjeta, sus datos pasan al formulario y el botón dice Actualizar", () => {
    findCard("Diseñar wireframes").querySelector(".card-title").click();

    expect(document.getElementById("task-name").value).toBe("Diseñar wireframes");
    expect(document.getElementById("task-assignee").value).toBe("Amanda Chindoy");
    expect(document.getElementById("task-status").value).toBe("HECHO");
    expect(submitButton().textContent).toBe("Actualizar");
  });

  test("al actualizar, cambian la tarjeta, el TaskManager y el backend, sin crear una tarea nueva", async () => {
    const { taskManager } = require("../js/app.js");

    findCard("Diseñar wireframes").querySelector(".card-title").click();
    document.getElementById("task-name").value = "Wireframes ya editados";
    document
      .getElementById("task-form")
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await flush();

    // la tarjeta
    expect(cardTitles()).toContain("Wireframes ya editados");
    expect(cardTitles()).not.toContain("Diseñar wireframes");
    // el objeto dentro de TaskManager
    expect(taskManager.getTaskById(1).nombre).toBe("Wireframes ya editados");
    expect(taskManager.getAllTasks()).toHaveLength(5);
    // el backend
    expect(getServer().tasks.find((task) => task.id === 1).name).toBe("Wireframes ya editados");
    expect(getServer().tasks).toHaveLength(5);
    // el formulario
    expect(submitButton().textContent).toBe("Guardar");
    expect(document.getElementById("task-name").value).toBe("");
    expect(document.getElementById("task-description").value).toBe("");
  });
});

describe("UI + backend: los datos persisten al recargar la página", () => {
  test("una tarea agregada sigue ahí después de recargar la página", async () => {
    await submitForm("Tarea que sobrevive");

    await loadApp({ keepServer: true }); // simula cerrar y volver a abrir la página

    expect(cardTitles()).toContain("Tarea que sobrevive");
    expect(counter("count-total")).toBe("6");
  });

  test("recargar varias veces no duplica las tareas", async () => {
    await loadApp({ keepServer: true });
    await loadApp({ keepServer: true });

    expect(cardTitles()).toHaveLength(5);
  });

  test("completar, eliminar y editar quedan guardados después de recargar", async () => {
    await clickAndWait(findCard("Escribir el README").querySelector(".done-button")); // POR HACER -> HECHO
    await clickAndWait(findCard("Preparar la demo").querySelector(".btn-delete")); // eliminar
    findCard("Validar el formulario").querySelector(".card-title").click(); // editar
    document.getElementById("task-name").value = "Formulario validado";
    document
      .getElementById("task-form")
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await flush();

    await loadApp({ keepServer: true });

    expect(cardTitles()).not.toContain("Preparar la demo");
    expect(cardTitles()).toContain("Formulario validado");
    expect(findCard("Escribir el README").querySelector(".badge").textContent).toBe("HECHO");
    expect(counter("count-total")).toBe("4");
  });

  test("lo que muestra la página coincide con lo que hay en el backend", async () => {
    await submitForm("Tarea para comparar");
    await clickAndWait(findCard("Escribir el README").querySelector(".done-button"));
    await clickAndWait(findCard("Preparar la demo").querySelector(".btn-delete"));

    expect(cardTitles()).toEqual(getServer().tasks.map((task) => task.name));
  });
});

describe("UI: filtro por estado", () => {
  function chooseFilter(value) {
    const select = document.getElementById("status-filter");
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  test("al elegir un estado, la lista muestra solo esas tareas", () => {
    chooseFilter("POR HACER");

    expect(cardTitles()).toEqual(["Escribir el README", "Preparar la demo"]);
  });

  test("el resumen sigue contando todas las tareas", () => {
    chooseFilter("HECHO");

    expect(cardTitles()).toEqual(["Diseñar wireframes"]);
    expect(counter("count-total")).toBe("5");
    expect(counter("count-por-hacer")).toBe("2");
  });

  test("al volver a 'Todas' se ven las 5 tareas", () => {
    chooseFilter("REVISIÓN");
    chooseFilter("");

    expect(cardTitles()).toHaveLength(5);
  });

  test("si ninguna tarea tiene ese estado, se muestra un mensaje", async () => {
    await clickAndWait(findCard("Validar el formulario").querySelector(".btn-delete")); // la única en REVISIÓN

    chooseFilter("REVISIÓN");

    expect(cardTitles()).toHaveLength(0);
    expect(document.getElementById("filter-empty").textContent).toBe("No hay tareas en estado REVISIÓN.");
  });

  test("al completar una tarea con el filtro POR HACER, sale de la lista filtrada", async () => {
    chooseFilter("POR HACER");

    await clickAndWait(findCard("Escribir el README").querySelector(".done-button"));

    expect(cardTitles()).toEqual(["Preparar la demo"]);
    expect(getServer().tasks.find((task) => task.id === 4).status).toBe("DONE");
  });
});

describe("UI: aviso mientras el servidor despierta", () => {
  test("el aviso empieza oculto, se muestra mientras despierta y se oculta al terminar", async () => {
    await loadApp();
    const banner = document.getElementById("wake-banner");

    expect(banner.classList.contains("d-none")).toBe(true);
    global.WAKE.onWaking();
    expect(banner.classList.contains("d-none")).toBe(false);
    global.WAKE.onAwake();
    expect(banner.classList.contains("d-none")).toBe(true);
  });
});
