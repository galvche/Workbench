const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { RouteStore, normalizeRoutePath, extractFolderName } = require("../src/routeStore");

describe("normalizeRoutePath", () => {
  it("normalizes Windows backslashes, quotes, and trailing slashes", () => {
    assert.equal(normalizeRoutePath(' "C:\\Proyectos\\Workbench\\" '), "C:/Proyectos/Workbench");
    assert.equal(normalizeRoutePath("C:\\"), "C:/");
    assert.equal(normalizeRoutePath("C:"), "C:/");
    assert.equal(normalizeRoutePath("///"), "/");
    assert.equal(normalizeRoutePath(""), "");
  });
});

describe("extractFolderName", () => {
  it("extracts folder names and drive labels", () => {
    assert.equal(extractFolderName("C:\\Proyectos\\Workbench"), "Workbench");
    assert.equal(extractFolderName("C:/"), "Unidad C");
    assert.equal(extractFolderName("/"), "Raíz");
  });
});

describe("RouteStore", () => {
  let tmpDir;
  let storePath;
  let store;

  beforeEach(async () => {
    tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "launcher-store-"));
    storePath = path.join(tmpDir, "nested", "routes.json");
    store = new RouteStore(storePath);
  });

  afterEach(async () => {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
  });

  it("returns empty array when storage file does not exist", async () => {
    const routes = await store.load();
    assert.deepEqual(routes, []);
  });

  it("adds, updates duplicates case-insensitively, and deletes routes on disk", async () => {
    const add1 = await store.add("Workbench", "C:\\Proyectos\\Workbench\\");
    assert.equal(add1.updated, false);
    assert.deepEqual(add1.routes, [{ name: "Workbench", path: "C:/Proyectos/Workbench" }]);

    const add2 = await store.add("Mi Workbench", "c:/proyectos/workbench");
    assert.equal(add2.updated, true);
    assert.deepEqual(add2.routes, [{ name: "Mi Workbench", path: "c:/proyectos/workbench" }]);

    const afterDelete = await store.remove("C:\\Proyectos\\Workbench");
    assert.deepEqual(afterDelete, []);
  });

  it("annotates filesystem existence and Explorer membership accurately", async () => {
    const existingDir = path.join(tmpDir, "real-folder");
    await fs.promises.mkdir(existingDir);

    const annotated = store.annotateExistence(
      [
        { name: "Real", path: normalizeRoutePath(existingDir) },
        { name: "Missing", path: normalizeRoutePath(path.join(tmpDir, "nope")) }
      ],
      [existingDir]
    );

    assert.equal(annotated[0].exists, true);
    assert.equal(annotated[0].isDirectory, true);
    assert.equal(annotated[0].inExplorer, true);
    assert.equal(annotated[1].exists, false);
    assert.equal(annotated[1].isDirectory, false);
    assert.equal(annotated[1].inExplorer, false);
  });
});
