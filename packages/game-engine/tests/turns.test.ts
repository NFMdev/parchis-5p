import test from "node:test";
import assert from "node:assert/strict";

import {
  advanceTurn,
  applyMove,
  resolveEndOfMove,
  rollDice
} from "../src/index.js";
import { createPieceLocation, createState } from "./test-helpers.js";

test("rollDice uses the injected die value and waits for a move when one exists", () => {
  const state = createState({
    redLocations: [
      createPieceLocation("track", 0),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  });

  const nextState = rollDice(state, 3);

  assert.deepEqual(nextState.dice.values, [3]);
  assert.equal(nextState.dice.hasRolled, true);
  assert.equal(nextState.turn.phase, "awaiting_move");
  assert.equal(nextState.turn.activePlayerColor, "red");
});

test("rollDice automatically advances when no legal moves exist", () => {
  const state = createState();

  const nextState = rollDice(state, 4);

  assert.equal(nextState.turn.activePlayerColor, "blue");
  assert.equal(nextState.turn.phase, "awaiting_roll");
  assert.deepEqual(nextState.dice.values, []);
  assert.equal(nextState.dice.hasRolled, false);
  assert.equal(nextState.turn.turnNumber, 2);
});

test("a rolled 6 does not grant an extra turn when no legal move exists", () => {
  const state = createState();

  const nextState = rollDice(state, 6);

  assert.equal(nextState.turn.activePlayerColor, "blue");
  assert.equal(nextState.turn.phase, "awaiting_roll");
  assert.equal(nextState.turn.turnNumber, 2);
});

test("rollDice rejects a second roll in the same turn", () => {
  const state = createState({ dieValue: 5 });

  assert.throws(() => rollDice(state, 3), /already rolled/);
});

test("advanceTurn resets dice state and moves to the next player", () => {
  const state = createState({
    dieValue: 2,
    activePlayerColor: "red",
    turnPhase: "awaiting_move"
  });

  const nextState = advanceTurn(state);

  assert.equal(nextState.turn.activePlayerColor, "blue");
  assert.equal(nextState.turn.phase, "awaiting_roll");
  assert.deepEqual(nextState.dice.values, []);
  assert.equal(nextState.dice.hasRolled, false);
});

test("resolveEndOfMove grants an extra turn after a 6", () => {
  const state = createState({
    dieValue: 6,
    redLocations: [
      createPieceLocation("track", 6),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    turnPhase: "awaiting_move"
  });

  const nextState = resolveEndOfMove(state);

  assert.equal(nextState.turn.activePlayerColor, "red");
  assert.equal(nextState.turn.phase, "awaiting_roll");
  assert.equal(nextState.turn.turnNumber, 2);
});

test("resolveEndOfMove ends the game when the active player has all pieces home", () => {
  const state = createState({
    dieValue: 2,
    redLocations: [
      createPieceLocation("home"),
      createPieceLocation("home"),
      createPieceLocation("home"),
      createPieceLocation("home")
    ],
    turnPhase: "awaiting_move"
  });

  const nextState = resolveEndOfMove(state);

  assert.equal(nextState.phase, "finished");
  assert.equal(nextState.winner, "red");
  assert.equal(nextState.players[0]?.hasFinished, true);
});

test("applyMove resolves the turn and marks a winner when the last piece finishes", () => {
  const state = createState({
    dieValue: 1,
    redLocations: [
      createPieceLocation("home-lane", 6),
      createPieceLocation("home"),
      createPieceLocation("home"),
      createPieceLocation("home")
    ],
    turnPhase: "awaiting_move"
  });

  const nextState = applyMove(state, { playerColor: "red", pieceId: "red-0" });

  assert.equal(nextState.phase, "finished");
  assert.equal(nextState.winner, "red");
  assert.equal(nextState.players[0]?.hasFinished, true);
  assert.deepEqual(nextState.players[0]?.pieces.map((piece) => piece.location.kind), [
    "home",
    "home",
    "home",
    "home"
  ]);
});
