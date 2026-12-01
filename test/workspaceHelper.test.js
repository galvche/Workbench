const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { extractTargetPaths, planFolderRemoval } = require("../src/workspaceHelper");

describe("extractTargetPaths", () => {
  it("extracts and deduplicates strings, Uri objects, and multi-select arrays", () => {
    const uriA = { fsPath: "C:\\Proyectos\\Alpha\\" };
    const uriB = { fsPath: "C:\\Proyectos\\Beta" };
    const uriADup = { fsPath: "c:/proyectos/alpha" };

    assert.deepEqual(extractTargetPaths(uriA), ["C:/Proyectos/Alpha"]);
    assert.deepEqual(extractTargetPaths(uriA, [uriA, uriB, uriADup]), [
      "C:/Proyectos/Alpha",
      "C:/Proyectos/Beta"
    ]);
    assert.deepEqual(extractTargetPaths("  C:\\Proyectos\\Gamma\\  "), ["C:/Proyectos/Gamma"]);
    assert.deepEqual(extractTargetPaths(undefined), []);
  });
});

describe("planFolderRemoval", () => {
  it("returns 'none' when workspace is empty or no paths match", () => {
    assert.deepEqual(planFolderRemoval([], ["C:/Proyectos/Alpha"]), {
      action: "none",
      removedCount: 0
    });
    assert.deepEqual(
      planFolderRemoval([{ uri: { fsPath: "C:\\Proyectos\\Alpha" }, name: "Alpha" }], ["C:/Otro"]),
      { action: "none", removedCount: 0 }
    );
  });

  it("plans 'closeAll' when removing the single remaining folder", () => {
    const folders = [{ uri: { fsPath: "C:\\Proyectos\\Alpha" }, name: "Alpha", index: 0 }];
    assert.deepEqual(planFolderRemoval(folders, ["c:/proyectos/alpha"]), {
      action: "closeAll",
      totalCount: 1,
      removedCount: 1
    });
  });

  it("plans 'removeOne' when removing one folder from a multi-root workspace", () => {
    const folders = [
      { uri: { fsPath: "C:\\Proyectos\\Alpha" }, name: "Alpha", index: 0 },
      { uri: { fsPath: "C:\\Proyectos\\Beta" }, name: "Beta", index: 1 }
    ];
    assert.deepEqual(planFolderRemoval(folders, ["C:/Proyectos/Beta"]), {
      action: "removeOne",
      index: 1,
      removedCount: 1
    });
  });

  it("plans 'replaceRemaining' when removing multiple non-contiguous folders atomically", () => {
    const alpha = { uri: { fsPath: "C:\\Proyectos\\Alpha" }, name: "Alpha", index: 0 };
    const beta = { uri: { fsPath: "C:\\Proyectos\\Beta" }, name: "Beta", index: 1 };
    const gamma = { uri: { fsPath: "C:\\Proyectos\\Gamma" }, name: "Gamma", index: 2 };

    assert.deepEqual(
      planFolderRemoval([alpha, beta, gamma], ["C:/Proyectos/Alpha", "C:/Proyectos/Gamma"]),
      {
        action: "replaceRemaining",
        totalCount: 3,
        remainingFolders: [beta],
        removedCount: 2
      }
    );
  });

  it("plans 'closeAll' when all open folders are targeted", () => {
    const folders = [
      { uri: { fsPath: "C:\\Proyectos\\Alpha" }, name: "Alpha", index: 0 },
      { uri: { fsPath: "C:\\Proyectos\\Beta" }, name: "Beta", index: 1 }
    ];
    assert.deepEqual(
      planFolderRemoval(folders, ["C:/Proyectos/Alpha", "C:/Proyectos/Beta"]),
      {
        action: "closeAll",
        totalCount: 2,
        removedCount: 2
      }
    );
  });
});
