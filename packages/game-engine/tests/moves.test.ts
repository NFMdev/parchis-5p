import test from "node:test";
import assert from "node:assert/strict";

import { applyMove, getLegalMoves, validateMove } from "../src/index.js";
import { createPieceLocation, createState } from "./test-helpers.js";

test("yard exit requires a roll of 5", () => {
  const state = createState({ dieValue: 4 });

  assert.deepEqual(getLegalMoves(state), []);

  const validation = validateMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(validation.valid, false);
  if (!validation.valid) {
    assert.equal(validation.errorCode, "move_not_legal");
  }
});

test("a piece can leave the yard with a roll of 5 onto its start cell", () => {
  const state = createState({ dieValue: 5 });

  const legalMoves = getLegalMoves(state);

  assert.equal(legalMoves.length, 4);
  assert.equal(legalMoves[0]?.to.kind, "track");
  if (legalMoves[0]?.to.kind === "track") {
    assert.equal(legalMoves[0].to.trackIndex, 0);
  }
});

test("captures are allowed on non-safe cells", () => {
  const state = createState({
    dieValue: 3,
    redLocations: [
      createPieceLocation("track", 0),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    blueLocations: [
      createPieceLocation("track", 3),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const validation = validateMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(validation.valid, true);
  if (validation.valid) {
    assert.equal(validation.move.captures.length, 1);
    assert.equal(validation.move.captures[0]?.pieceId, "blue-0");
  }

  const nextState = applyMove(state, { playerColor: "red", pieceId: "red-0" });
  const bluePiece = nextState.players[1]?.pieces[0];
  const redPiece = nextState.players[0]?.pieces[0];

  assert.equal(redPiece?.location.kind, "track");
  if (redPiece?.location.kind === "track") {
    assert.equal(redPiece.location.trackIndex, 3);
  }
  assert.deepEqual(bluePiece?.location, { kind: "yard" });
});

test("safe cells cannot be captured", () => {
  const state = createState({
    dieValue: 5,
    redLocations: [
      createPieceLocation("track", 2),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    blueLocations: [
      createPieceLocation("track", 7),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const validation = validateMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(validation.valid, false);
  if (!validation.valid) {
    assert.equal(validation.errorCode, "move_not_legal");
  }
});

test("a piece cannot leave the yard if its safe start cell is occupied by an opponent", () => {
  const state = createState({
    dieValue: 5,
    blueLocations: [
      createPieceLocation("track", 0),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const validation = validateMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(validation.valid, false);
  if (!validation.valid) {
    assert.equal(validation.errorCode, "move_not_legal");
  }
});

test("exact movement is required to finish", () => {
  const state = createState({
    dieValue: 2,
    redLocations: [
      createPieceLocation("home-lane", 6),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const legalMoves = getLegalMoves(state);

  assert.deepEqual(legalMoves, []);
});

test("blockades cannot be passed through", () => {
  const state = createState({
    dieValue: 4,
    redLocations: [
      createPieceLocation("track", 0),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    blueLocations: [
      createPieceLocation("track", 2),
      createPieceLocation("track", 2),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const validation = validateMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(validation.valid, false);
  if (!validation.valid) {
    assert.equal(validation.errorCode, "move_not_legal");
  }
});

test("a roll of 6 grants an extra turn", () => {
  const state = createState({
    dieValue: 6,
    redLocations: [
      createPieceLocation("track", 0),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const nextState = applyMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(nextState.turn.activePlayerColor, "red");
  assert.equal(nextState.turn.phase, "awaiting_roll");
  assert.deepEqual(nextState.dice.values, []);
  assert.equal(nextState.dice.hasRolled, false);
});

test("applyMove rejects moves for non-active players", () => {
  const state = createState({
    dieValue: 5,
    activePlayerColor: "red"
  });

  assert.throws(
    () => applyMove(state, { playerColor: "blue", pieceId: "blue-0" }),
    /active player/
  );
});
