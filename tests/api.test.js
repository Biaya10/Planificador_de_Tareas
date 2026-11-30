// Pruebas de js/api.js: la traducción entre el frontend y el backend, y el manejo de errores de fetch.
const { TaskApi, ApiError, toApi, fromApi } = require("../js/api.js");

// Crea una respuesta como la de fetch
function response(status, data) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

const frontTask = {
  nombre: "Preparar sustentación",
  descripcion: "Diapositivas del Sprint 4",
  asignadoA: "Amanda Chindoy",
  fechaDeEntrega: "2026-12-05",
  estado: "REVISIÓN",
};

const apiTask = {
  id: 3,
  name: "Preparar sustentación",
  description: "Diapositivas del Sprint 4",
  assignedTo: "Amanda Chindoy",
  dueDate: "2026-12-05",
  status: "IN_REVIEW",
};

afterEach(() => {
  delete global.fetch;
});

describe("Conversión entre frontend (español) y backend (inglés)", () => {
  test("toApi traduce los campos y el estado al formato del backend", () => {
    const { id, ...expected } = apiTask;
    expect(toApi(frontTask)).toEqual(expected);
  });

  test("fromApi traduce la respuesta del backend al formato del frontend", () => {
    expect(fromApi(apiTask)).toEqual({ id: 3, ...frontTask });
  });

  test("los 4 estados se traducen en las dos direcciones", () => {
    const pairs = [
      ["POR HACER", "PENDING"],
      ["EN PROCESO", "IN_PROGRESS"],
      ["REVISIÓN", "IN_REVIEW"],
      ["HECHO", "DONE"],
    ];
    pairs.forEach(([front, back]) => {
      expect(toApi({ ...frontTask, estado: front }).status).toBe(back);
      expect(fromApi({ ...apiTask, status: back }).estado).toBe(front);
    });
  });
});

describe("TaskApi: peticiones al backend", () => {
  test("create hace POST /api/tasks con el JSON en inglés y devuelve la tarea con su id", async () => {
    global.fetch = jest.fn().mockResolvedValue(response(201, apiTask));

    const created = await TaskApi.create(frontTask);

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe("https://planificador-de-tareas-backend-fde7d.containers.snapdeploy.app/api/tasks");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body).status).toBe("IN_REVIEW");
    expect(created.id).toBe(3);
    expect(created.estado).toBe("REVISIÓN");
  });

  test("update hace PUT /api/tasks/{id}", async () => {
    global.fetch = jest.fn().mockResolvedValue(response(200, apiTask));

    await TaskApi.update(3, frontTask);

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toBe("https://planificador-de-tareas-backend-fde7d.containers.snapdeploy.app/api/tasks/3");
    expect(options.method).toBe("PUT");
  });

  test("remove hace DELETE /api/tasks/{id} y acepta el 204 sin body", async () => {
    global.fetch = jest.fn().mockResolvedValue(response(204, null));

    await expect(TaskApi.remove(3)).resolves.toBeNull();
    expect(global.fetch.mock.calls[0][1].method).toBe("DELETE");
  });
});

describe("TaskApi: errores", () => {
  test("un 400 se convierte en ApiError con los errores por campo", async () => {
    const errors = { name: "El nombre es obligatorio" };
    global.fetch = jest.fn().mockResolvedValue(response(400, { message: "Datos inválidos", errors }));

    const error = await TaskApi.create(frontTask).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.errors).toEqual(errors);
  });

  test("un 404 se convierte en ApiError con el mensaje del servidor", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(response(404, { message: "No existe una tarea con id: 99" }));

    const error = await TaskApi.remove(99).catch((e) => e);

    expect(error.status).toBe(404);
    expect(error.message).toBe("No existe una tarea con id: 99");
  });

  test("si el backend está apagado, el error tiene status 0 y un mensaje claro", async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await TaskApi.getAll().catch((e) => e);

    expect(error.status).toBe(0);
    expect(error.message).toMatch("No se pudo conectar con el servidor");
  });
});
