/**
 * Jix Studio - Premium Jigsaw Puzzle
 * Powered by GSAP & Draggable
 */

const imageInput = document.getElementById("imageInput");
const puzzleBoard = document.getElementById("puzzleBoard");
const gridSizeSelect = document.getElementById("gridSize");
const shuffleBtn = document.getElementById("shuffleBtn");
const solveBtn = document.getElementById("solveBtn");
const hintBtn = document.getElementById("hintBtn");

let pieces = [];
let imgUrl = "";
let imgWidth = 0;
let imgHeight = 0;
let boardWidth = 600;
let boardHeight = 600;
let gridRows = 4;
let gridCols = 4;
let totalPieces = 16;
let matchedCount = 0;

// Register GSAP Draggable
gsap.registerPlugin(Draggable);

function updateStats() {
  // Stats placeholder
}

// Initialization
function init() {
  updateBoardSize();
  imageInput.addEventListener("change", handleImageUpload);
  shuffleBtn.addEventListener("click", shufflePieces);
  solveBtn.addEventListener("click", autoSolve);
  hintBtn.addEventListener("click", giveHint);

  // Auto-rebuild on difficulty change
  gridSizeSelect.addEventListener("change", () => {
    gridRows = parseInt(gridSizeSelect.value);
    gridCols = gridRows;
    totalPieces = gridRows * gridCols;
    
    if (imgUrl) {
      updateBoardSize();
      createPuzzle();
      setTimeout(shufflePieces, 600);
    }
  });

  window.addEventListener("resize", () => {
    updateBoardSize();
    if (imgUrl) createPuzzle();
  });
}

function updateBoardSize() {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const isMobile = vw < 768;
  
  // Header is smaller on mobile, adjust available space accordingly
  const headerOffset = isMobile ? 180 : 220;
  const availableHeight = Math.max(vh - headerOffset, 300); 
  const availableWidth = vw * (isMobile ? 0.95 : 0.9);

  if (imgWidth && imgHeight) {
    const aspectRatio = imgWidth / imgHeight;
    if (availableWidth / availableHeight > aspectRatio) {
      boardHeight = availableHeight;
      boardWidth = availableHeight * aspectRatio;
    } else {
      boardWidth = availableWidth;
      boardHeight = availableWidth / aspectRatio;
    }
  } else {
    boardWidth = Math.min(availableWidth, availableHeight);
    boardHeight = boardWidth;
  }

  // Final sanity check to avoid sub-pixel blurring
  boardWidth = Math.floor(boardWidth);
  boardHeight = Math.floor(boardHeight);
}

async function handleImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      imgUrl = event.target.result;
      imgWidth = img.width;
      imgHeight = img.height;
      
      gridRows = parseInt(gridSizeSelect.value);
      gridCols = gridRows;
      totalPieces = gridRows * gridCols;
      
      updateBoardSize(); 
      createPuzzle();
      
      // Dramatic reveal sequence
      setTimeout(() => {
        if (pieces.length > 0) shufflePieces();
      }, 1200); 
    };
    img.onerror = () => {
      alert("Invalid image file. Please choose a different one.");
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

function createPuzzle() {
  if (!imgUrl || boardWidth <= 0) return;

  // Reset stage
  puzzleBoard.innerHTML = "";
  pieces = [];
  matchedCount = 0;
  
  const emptyState = document.querySelector('.empty-state');
  if (emptyState) emptyState.style.display = 'none';

  const pieceWidth = boardWidth / gridCols;
  const pieceHeight = boardHeight / gridRows;

  // Apply board visuals
  puzzleBoard.style.width = `${boardWidth}px`;
  puzzleBoard.style.height = `${boardHeight}px`;
  puzzleBoard.style.setProperty('--grid-w', `${pieceWidth}px`);
  puzzleBoard.style.setProperty('--grid-h', `${pieceHeight}px`);
  
  const gridOverlay = document.createElement('div');
  gridOverlay.className = 'grid-overlay';
  puzzleBoard.appendChild(gridOverlay);

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const piece = document.createElement("div");
      piece.className = "puzzle-piece";
      
      // Precise dimensions
      piece.style.width = `${pieceWidth}px`;
      piece.style.height = `${pieceHeight}px`;
      
      const homeX = c * pieceWidth;
      const homeY = r * pieceHeight;

      // Pixel-perfect background slicing
      piece.style.backgroundImage = `url("${imgUrl}")`;
      piece.style.backgroundSize = `${boardWidth}px ${boardHeight}px`;
      piece.style.backgroundPosition = `-${homeX}px -${homeY}px`;

      piece.dataset.homeX = homeX;
      piece.dataset.homeY = homeY;
      piece.dataset.id = `${r}-${c}`;

      // Start position (matched state for the reveal)
      gsap.set(piece, {
        x: homeX,
        y: homeY,
        opacity: 0,
        scale: 0.9,
      });

      puzzleBoard.appendChild(piece);
      pieces.push(piece);

      // Smooth arrival animation
      gsap.to(piece, {
        opacity: 1,
        scale: 1,
        duration: 0.5,
        delay: (r * gridCols + c) * 0.02,
        ease: "power2.out",
      });

      initDraggable(piece, homeX, homeY);
    }
  }
}

function initDraggable(piece, homeX, homeY) {
  const pieceWidth = boardWidth / gridCols;
  const pieceHeight = boardHeight / gridRows;
  const thresh = Math.min(pieceWidth, pieceHeight) * 0.3;

  Draggable.create(piece, {
    type: "x,y",
    edgeResistance: 0.65,
    inertia: true,
    zIndexBoost: true,
    allowContextMenu: true,
    allowNativeTouchScrolling: true,
    autoScroll: 2,
    liveSnap: {
      x: (value) => {
        // Snap only when near the board grid
        if (value >= -60 && value <= boardWidth - pieceWidth + 60) {
            const gridVal = Math.round(value / pieceWidth) * pieceWidth;
            if (Math.abs(value - gridVal) < 30) return gridVal;
        }
        return value;
      },
      y: (value) => {
        if (value >= -60 && value <= boardHeight - pieceHeight + 60) {
            const gridVal = Math.round(value / pieceHeight) * pieceHeight;
            if (Math.abs(value - gridVal) < 30) return gridVal;
        }
        return value;
      },
    },
    onDragStart: function() {
        gsap.set(this.target, { zIndex: 1000 });
    },
    onRelease: function() {
        if (!this.target.classList.contains('matched')) {
            gsap.set(this.target, { zIndex: 500 });
        } else {
            gsap.set(this.target, { zIndex: 1 });
        }
        
        gsap.to(this.target, {
            scale: 1,
            boxShadow: "0 4px 15px rgba(0,0,0,0.4)",
            duration: 0.2,
        });

        const currentX = gsap.getProperty(this.target, "x");
        const currentY = gsap.getProperty(this.target, "y");
        const dx = Math.abs(currentX - homeX);
        const dy = Math.abs(currentY - homeY);

        if (dx < thresh && dy < thresh) {
            snapToHome(this.target, homeX, homeY);
        }
    },
    onPress: function () {
        gsap.to(this.target, {
            scale: 1.05,
            boxShadow: "0 25px 50px rgba(0,0,0,0.6)",
            duration: 0.2,
        });
    },
  });
}

function snapToHome(piece, homeX, homeY) {
  if (piece.classList.contains("matched")) return;

  piece.classList.add("matched");
  matchedCount++;
  updateStats();

  const draggables = Draggable.get(piece);
  if (draggables) draggables.disable();

  gsap.to(piece, {
    x: homeX,
    y: homeY,
    rotation: 0,
    duration: 0.5,
    ease: "expo.out",
    onComplete: () => {
      gsap.fromTo(
        piece,
        { outline: "2px solid #6366f1", outlineOffset: "0px" },
        {
          outline: "0px solid transparent",
          outlineOffset: "20px",
          duration: 1,
          ease: "power2.out",
        },
      );
      checkWin();
    },
  });
}

function shufflePieces() {
  if (!pieces.length) return;

  matchedCount = 0;
  updateStats();

  const pieceWidth = boardWidth / gridCols;
  const pieceHeight = boardHeight / gridRows;

  pieces.forEach((piece) => {
    piece.classList.remove("matched");
    const draggables = Draggable.get(piece);
    if (draggables) draggables.enable();
    
    // Scatters pieces with a balanced spread around the center
    const spreadX = boardWidth * 0.6;
    const spreadY = boardHeight * 0.6;
    const randomAreaX = (boardWidth / 2 - pieceWidth / 2) + (Math.random() - 0.5) * spreadX;
    const randomAreaY = (boardHeight / 2 - pieceHeight / 2) + (Math.random() - 0.5) * spreadY;

    gsap.to(piece, {
      x: randomAreaX,
      y: randomAreaY,
      rotation: (Math.random() - 0.5) * 40,
      duration: 1.8,
      ease: "expo.inOut",
      delay: Math.random() * 0.2,
    });
  });
}

function autoSolve() {
  if (!pieces.length) return;

  pieces.forEach((piece, index) => {
    const homeX = parseFloat(piece.dataset.homeX);
    const homeY = parseFloat(piece.dataset.homeY);

    gsap.to(piece, {
      x: homeX,
      y: homeY,
      rotation: 0,
      duration: 2.2,
      ease: "expo.inOut",
      delay: index * 0.04,
      onStart: () => {
        if (!piece.classList.contains("matched")) {
          piece.classList.add("matched");
          matchedCount++;
          updateStats();
          const draggables = Draggable.get(piece);
          if (draggables) draggables.disable();
        }
      },
    });
  });
}

function giveHint() {
  const unmatched = pieces.filter((p) => !p.classList.contains("matched"));
  if (!unmatched.length) return;

  const piece = unmatched[Math.floor(Math.random() * unmatched.length)];
  const homeX = parseFloat(piece.dataset.homeX);
  const homeY = parseFloat(piece.dataset.homeY);

  snapToHome(piece, homeX, homeY);
}

function checkWin() {
  if (matchedCount === totalPieces) {
    const tl = gsap.timeline();
    tl.to(pieces, {
      scale: 1.01,
      duration: 0.6,
      ease: "power2.out"
    });

    tl.to(".puzzle-board", { 
      boxShadow: "0 0 160px var(--accent-glow)", 
      borderColor: "var(--accent)",
      duration: 1,
      yoyo: true, 
      repeat: 1 
    }, 0);

    setTimeout(() => {
        createConfetti();
        alert("✨ Technical Masterpiece Restored! ✨");
    }, 800);
  }
}

function createConfetti() {
    for(let i=0; i<60; i++) {
        const confetti = document.createElement("div");
        confetti.style.position = "fixed";
        confetti.style.width = "10px";
        confetti.style.height = "10px";
        confetti.style.backgroundColor = Math.random() > 0.5 ? "var(--accent)" : "var(--secondary)";
        confetti.style.left = "50%";
        confetti.style.top = "50%";
        confetti.style.zIndex = "2000";
        confetti.style.borderRadius = "2px";
        document.body.appendChild(confetti);

        gsap.to(confetti, {
            x: (Math.random() - 0.5) * window.innerWidth,
            y: (Math.random() - 0.5) * window.innerHeight,
            rotation: Math.random() * 1080,
            opacity: 0,
            duration: 2.5,
            ease: "power4.out",
            onComplete: () => confetti.remove()
        });
    }
}

// Start Application
init();
