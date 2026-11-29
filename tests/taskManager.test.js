// Pruebas unitarias de la clase TaskManager (la lista de tareas en memoria).
// Aquí no se llama a la API: los ids los pone la prueba, como si vinieran de MySQL.
const { loadApp, makeTask } = require("./helpers");

let Task;
let TaskManager;
let manager;

beforeEach(async () => {
  ({ Task, TaskManager } = await loadApp());
  manager = new TaskManager(); // un manager vacío
});

describe("TaskManager.addTask (agregar)", () => {
  test("agrega la tarea al arreglo conservando el id que le dio el backend", () => {
    const task = manager.addTask(makeTask(Task, { id: 7 }));

    expect(manager.getAllTasks()).toHaveLength(1);
    expect(task.id).toBe(7);
  });

  test("agrega las tareas en orden", () => {
    const first = manager.addTask(makeTask(Task, { id: 1 }));
    const second = manager.addTask(makeTask(Task, { id: 2, nombre: "Otra tarea distinta" }));

    expect(manager.getAllTasks()).toEqual([first, second]);
  });
});

describe("TaskManager.setTasks (cargar la lista del backend)", () => {
  test("reemplaza todas las tareas por las recibidas", () => {
    manager.addTask(makeTask(Task, { id: 1 }));
    const fromServer = [makeTask(Task, { id: 10 }), makeTask(Task, { id: 11 })];

    manager.setTasks(fromServer);

    expect(manager.getAllTasks().map((task) => task.id)).toEqual([10, 11]);
  });
});

describe("TaskManager.deleteTask (eliminar)", () => {
  test("quita del arreglo la tarea con ese id", () => {
    const task = manager.addTask(makeTask(Task, { id: 1 }));
    manager.deleteTask(task.id);

    expect(manager.getAllTasks()).toHaveLength(0);
  });

  test("solo elimina la tarea indicada", () => {
    const first = manager.addTask(makeTask(Task, { id: 1 }));
    const second = manager.addTask(makeTask(Task, { id: 2, nombre: "Otra tarea distinta" }));

    manager.deleteTask(first.id);

    expect(manager.getAllTasks()).toEqual([second]);
  });

  test("si el id no existe, no cambia nada", () => {
    manager.addTask(makeTask(Task, { id: 1 }));
    manager.deleteTask(999);

    expect(manager.getAllTasks()).toHaveLength(1);
  });
});

describe("TaskManager.updateTask (actualizar)", () => {
  test("cambia el estado de la tarea", () => {
    const task = manager.addTask(makeTask(Task, { id: 1 }));
    manager.updateTask(task.id, "HECHO");

    expect(manager.getTaskById(task.id).estado).toBe("HECHO");
  });

  test("no modifica otras tareas", () => {
    const first = manager.addTask(makeTask(Task, { id: 1 }));
    const second = manager.addTask(makeTask(Task, { id: 2, nombre: "Otra tarea distinta" }));

    manager.updateTask(first.id, "HECHO");

    expect(second.estado).toBe("POR HACER");
  });

  test("si el id no existe, no falla", () => {
    expect(() => manager.updateTask(999, "HECHO")).not.toThrow();
  });
});

describe("TaskManager.assignTask (asignar a)", () => {
  test("cambia la persona asignada", () => {
    const task = manager.addTask(makeTask(Task, { id: 1 }));
    manager.assignTask(task.id, "Carlos Pérez");

    expect(manager.getTaskById(task.id).asignadoA).toBe("Carlos Pérez");
  });

  test("si el id no existe, no falla", () => {
    expect(() => manager.assignTask(999, "Carlos Pérez")).not.toThrow();
  });
});

describe("TaskManager.editTask (editar)", () => {
  test("modifica todos los campos de la tarea", () => {
    const task = manager.addTask(makeTask(Task, { id: 1 }));

    manager.editTask(task.id, {
      nombre: "Nombre nuevo largo",
      descripcion: "Descripción nueva bastante larga",
      asignadoA: "Laura Gómez",
      fechaDeEntrega: "2026-12-15",
      estado: "EN PROCESO",
    });

    expect(manager.getTaskById(task.id)).toMatchObject({
      nombre: "Nombre nuevo largo",
      asignadoA: "Laura Gómez",
      fechaDeEntrega: "2026-12-15",
      estado: "EN PROCESO",
    });
  });
});

describe("TaskManager.setFilter y getVisibleTasks (filtro por estado)", () => {
  test("sin filtro se ven todas las tareas", () => {
    manager.addTask(makeTask(Task, { id: 1 }));
    manager.addTask(makeTask(Task, { id: 2, estado: "HECHO" }));

    expect(manager.getVisibleTasks()).toHaveLength(2);
  });

  test("con filtro solo se ven las tareas de ese estado", () => {
    manager.addTask(makeTask(Task, { id: 1 }));
    const done = manager.addTask(makeTask(Task, { id: 2, estado: "HECHO" }));

    manager.setFilter("HECHO");

    expect(manager.getVisibleTasks()).toEqual([done]);
    expect(manager.getAllTasks()).toHaveLength(2); // el filtro no borra tareas
  });
});
