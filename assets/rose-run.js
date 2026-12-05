(() => {
  "use strict";

  const stages = [
    {
      title: "First Move",
      moves: 15,
      rows: [".R..E", ".#.#.", "..R..", ".#.#.", "S..R."]
    },
    {
      title: "The Long Way",
      moves: 19,
      rows: ["R..#E", ".#R#.", ".#...", ".###.", "S..R."]
    },
    {
      title: "Final Groove",
      moves: 20,
      rows: ["R.#.E", ".#.R.", "....#", "##.#.", "S...R"]
    }
  ];

  const size = 5;
  const directions = {
    up: [-1, 0],
    right: [0, 1],
    down: [1, 0],
    left: [0, -1]
  };
  const directionKeys = {
    ArrowUp: "up",
    ArrowRight: "right",
    ArrowDown: "down",
    ArrowLeft: "left"
  };
  const tileIcons = { player: "♟", won: "♟", rose: "✿", thorn: "×" };

  const game = document.querySelector("[data-game]");
  const board = game.querySelector("[data-board]");
  const stageCount = game.querySelector("[data-stage-count]");
  const stageTitle = game.querySelector("[data-stage-title]");
  const moves = game.querySelector("[data-moves]");
  const score = game.querySelector("[data-score]");
  const boardSummary = game.querySelector("[data-board-summary]");
  const status = game.querySelector("[data-status]");
  const directionButtons = [...game.querySelectorAll("[data-move]")];
  const undo = game.querySelector("[data-undo]");
  const reset = game.querySelector("[data-reset]");
  const next = game.querySelector("[data-next]");

  let stageIndex = 0;
  let stage;
  let tiles;
  let recordPosition;
  let roses;
  let position;
  let remaining;
  let picked;
  let moveHistory;
  let pressedTimer;

  const squares = Array.from({ length: size * size }, (_, index) => {
    const square = document.createElement("div");
    const icon = document.createElement("span");
    square.className = "rose-square";
    square.dataset.index = index;
    square.setAttribute("aria-hidden", "true");
    icon.className = "rose-square__icon";
    square.append(icon);
    if (index < size) {
      const file = document.createElement("span");
      file.className = "rose-square__file";
      file.textContent = "ABCDE"[index];
      square.append(file);
    }
    if (index % size === 0) {
      const rank = document.createElement("span");
      rank.className = "rose-square__rank";
      rank.textContent = size - Math.floor(index / size);
      square.append(rank);
    }
    board.append(square);
    return { square, icon };
  });

  function coordinate(index) {
    return "ABCDE"[index % size] + (size - Math.floor(index / size));
  }

  function destination(direction) {
    const [rowOffset, columnOffset] = directions[direction];
    const row = Math.floor(position / size) + rowOffset;
    const column = position % size + columnOffset;
    if (row < 0 || row >= size || column < 0 || column >= size) return -1;
    return row * size + column;
  }

  function unlocked() {
    return picked.size === roses.length;
  }

  function complete() {
    return position === recordPosition && unlocked();
  }

  function tileType(index) {
    if (index === position) return complete() ? "won" : "player";
    if (index === recordPosition) return unlocked() ? "open" : "record";
    if (picked.has(index)) return "collected";
    if (tiles[index] === "#") return "thorn";
    if (tiles[index] === "R") return "rose";
    return "empty";
  }

  function stepSummary() {
    return [
      "Pawn at " + coordinate(position) + ".",
      picked.size + " of " + roses.length + " roses collected.",
      remaining + " moves left."
    ].join(" ");
  }

  function setStatus(message) {
    status.textContent = message;
  }

  function render() {
    const finished = complete();
    const playable = !finished && remaining > 0;
    const neighbors = new Set(Object.keys(directions).map(destination));

    squares.forEach(({ square, icon }, index) => {
      const type = tileType(index);
      square.dataset.square = type;
      square.toggleAttribute("data-neighbor", playable && neighbors.has(index) && type !== "thorn" && type !== "record");
      icon.textContent = tileIcons[type] || "";
    });

    stageCount.textContent = "Board " + (stageIndex + 1) + " of " + stages.length;
    stageTitle.textContent = stage.title;
    score.textContent = picked.size + "/" + roses.length;
    moves.textContent = remaining;
    undo.setAttribute("aria-disabled", String(moveHistory.length === 0));
    directionButtons.forEach((button) => button.setAttribute("aria-disabled", String(!playable)));
    next.hidden = !finished;
    next.textContent = stageIndex === stages.length - 1 ? "Play again" : "Next board";

    const availableRoses = roses.filter((index) => !picked.has(index)).map(coordinate);
    const thorns = [...tiles.matchAll(/#/g)].map((match) => coordinate(match.index));
    boardSummary.textContent = [
      stepSummary(),
      availableRoses.length ? "Roses at " + availableRoses.join(", ") + "." : "All roses collected.",
      "Record at " + coordinate(recordPosition) + (unlocked() ? ", unlocked." : ", locked."),
      "Thorns at " + thorns.join(", ") + "."
    ].join(" ");
  }

  function loadStage(message) {
    stage = stages[stageIndex];
    tiles = stage.rows.join("");
    recordPosition = tiles.indexOf("E");
    roses = [...tiles.matchAll(/R/g)].map((match) => match.index);
    position = tiles.indexOf("S");
    remaining = stage.moves;
    picked = new Set();
    moveHistory = [];
    render();
    setStatus(message);
  }

  function move(direction) {
    if (complete() || remaining === 0) return;
    const target = destination(direction);
    if (target === -1) {
      setStatus("That is the edge of the board.");
      return;
    }
    if (tiles[target] === "#") {
      setStatus("Thorns at " + coordinate(target) + ".");
      return;
    }
    if (target === recordPosition && !unlocked()) {
      setStatus("The record unlocks when you collect every rose.");
      return;
    }

    moveHistory.push({ position, remaining, picked: new Set(picked) });
    position = target;
    remaining--;
    const foundRose = tiles[target] === "R" && !picked.has(target);
    if (foundRose) picked.add(target);
    render();

    if (complete()) {
      setStatus(stageIndex === stages.length - 1 ? "Rose Run complete. You cleared all three boards." : "Record reached. You cleared " + stage.title + ".");
    } else if (remaining === 0) {
      setStatus("Out of moves. Undo your last step or restart the board.");
    } else {
      if (foundRose && unlocked()) {
        setStatus("The record is unlocked. " + remaining + " moves left.");
      } else if (foundRose) {
        setStatus("Rose collected at " + coordinate(position) + ". " + remaining + " moves left.");
      } else {
        setStatus("Pawn at " + coordinate(position) + ". " + remaining + " moves left.");
      }
    }
  }

  function flashDirection(direction) {
    window.clearTimeout(pressedTimer);
    directionButtons.forEach((button) => button.toggleAttribute("data-pressed", button.dataset.move === direction));
    pressedTimer = window.setTimeout(() => {
      directionButtons.forEach((button) => button.removeAttribute("data-pressed"));
    }, 130);
  }

  directionButtons.forEach((button) => {
    button.addEventListener("click", () => move(button.dataset.move));
  });

  game.addEventListener("keydown", (event) => {
    const direction = directionKeys[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target !== board && !event.target.closest("[data-move]")) return;
    event.preventDefault();
    if (event.repeat) return;
    flashDirection(direction);
    move(direction);
  });

  board.addEventListener("click", (event) => {
    const square = event.target.closest("[data-index]");
    if (!square) return;
    const index = Number(square.dataset.index);
    const direction = Object.keys(directions).find((choice) => destination(choice) === index);
    if (direction) move(direction);
  });

  undo.addEventListener("click", () => {
    if (moveHistory.length === 0) return;
    ({ position, remaining, picked } = moveHistory.pop());
    render();
    setStatus("Move undone. Pawn at " + coordinate(position) + ".");
  });

  reset.addEventListener("click", () => loadStage("Board restarted."));

  next.addEventListener("click", () => {
    stageIndex = (stageIndex + 1) % stages.length;
    loadStage(stages[stageIndex].title + ".");
    board.focus();
  });

  loadStage("Collect the three roses, then reach the record.");
})();
