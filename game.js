// Configuration du jeu
const BLOCK_SIZE = {
    width: 3,
    height: 1,
    depth: 3
};

let scene, camera, renderer;
let stack = [];
let currentBlock;
let score = 0;
let bestScore = 0;
let gameRunning = false;
let gameStarted = false;
let direction = 1;
let speed = 0.05;
let animationId = null;

// Charger le meilleur score depuis localStorage
function loadBestScore() {
    const saved = localStorage.getItem('towerStackBestScore');
    bestScore = saved ? parseInt(saved) : 0;
    updateBestScoreDisplay();
}

// Sauvegarder le meilleur score dans localStorage
function saveBestScore() {
    localStorage.setItem('towerStackBestScore', bestScore.toString());
}

// Mettre à jour l'affichage du meilleur score
function updateBestScoreDisplay() {
    const menuScore = document.getElementById('best-score-menu');
    const gameScore = document.getElementById('best-score-value');
    
    if (menuScore) menuScore.textContent = bestScore;
    if (gameScore) gameScore.textContent = bestScore;
}

// Créer les particules d'arrière-plan
function createParticles() {
    const container = document.getElementById('particles');
    for (let i = 0; i < 50; i++) {
        const particle = document.createElement('div');
        particle.style.position = 'absolute';
        particle.style.width = Math.random() * 10 + 5 + 'px';
        particle.style.height = particle.style.width;
        particle.style.background = 'rgba(255, 255, 255, 0.5)';
        particle.style.borderRadius = '50%';
        particle.style.left = Math.random() * 100 + '%';
        particle.style.top = Math.random() * 100 + '%';
        particle.style.animation = `float ${Math.random() * 10 + 5}s ease-in-out infinite`;
        particle.style.animationDelay = Math.random() * 5 + 's';
        container.appendChild(particle);
    }
    
    // Ajouter l'animation CSS
    const style = document.createElement('style');
    style.textContent = `
        @keyframes float {
            0%, 100% { transform: translateY(0) translateX(0); }
            25% { transform: translateY(-20px) translateX(10px); }
            50% { transform: translateY(-40px) translateX(-10px); }
            75% { transform: translateY(-20px) translateX(5px); }
        }
    `;
    document.head.appendChild(style);
}

// Démarrer le jeu
function startGame() {
    document.getElementById('home-menu').classList.add('hidden');
    document.getElementById('game-ui').classList.remove('hidden');
    gameStarted = true;
    gameRunning = true;
    score = 0;
    document.getElementById('score').textContent = 'Score: 0';
    updateBestScoreDisplay();
    init();
}

// Retour au menu
function returnToMenu() {
    document.getElementById('game-over').classList.add('hidden');
    document.getElementById('game-ui').classList.add('hidden');
    document.getElementById('home-menu').classList.remove('hidden');
    gameStarted = false;
    gameRunning = false;
    
    if (renderer) {
        cleanupScene();
    }
}

// Initialisation
function init() {
    if (renderer) {
        cleanupScene();
    }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);

    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(5, 5, 5);
    camera.lookAt(0, 0, 0);

    if (!renderer) {
        renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        document.body.appendChild(renderer.domElement);
    }

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    stack = [];
    currentBlock = null;
    direction = 1;
    speed = 0.05;

    addBlock(0, 0, 0, BLOCK_SIZE.width, BLOCK_SIZE.depth, true);
    addBlock(-5, BLOCK_SIZE.height, 0, BLOCK_SIZE.width, BLOCK_SIZE.depth, false);

    animate();
}

// Nettoyer la scène proprement
function cleanupScene() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    if (scene) {
        scene.traverse(function(object) {
            if (object.geometry) {
                object.geometry.dispose();
            }
            if (object.material) {
                if (Array.isArray(object.material)) {
                    object.material.forEach(material => material.dispose());
                } else {
                    object.material.dispose();
                }
            }
        });

        while(scene.children.length > 0) {
            scene.remove(scene.children[0]);
        }
    }
}

// Ajouter un bloc
function addBlock(x, y, z, width, depth, isStatic) {
    const hue = (stack.length * 10) % 360;
    const color = new THREE.Color(`hsl(${hue}, 70%, 60%)`);
    
    const geometry = new THREE.BoxGeometry(width, BLOCK_SIZE.height, depth);
    const material = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geometry, material);
    
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    scene.add(mesh);
    
    if (isStatic) {
        stack.push({
            mesh,
            width,
            depth,
            x,
            z
        });
    } else {
        currentBlock = {
            mesh,
            width,
            depth,
            direction: 'x'
        };
    }
}

// Placer un bloc
function placeBlock(e) {
    if (!gameRunning || !gameStarted) return;
    
    if (e && e.target && (e.target.tagName === 'BUTTON' || e.target.closest('#game-over') || e.target.closest('#home-menu'))) {
        return;
    }

    const currentPos = currentBlock.mesh.position;
    const lastBlock = stack[stack.length - 1];
    
    const deltaX = currentPos.x - lastBlock.x;
    const deltaZ = currentPos.z - lastBlock.z;
    
    const overlapX = currentBlock.width - Math.abs(deltaX);
    const overlapZ = currentBlock.depth - Math.abs(deltaZ);
    
    if (overlapX > 0 && overlapZ > 0) {
        const newWidth = currentBlock.direction === 'x' ? overlapX : currentBlock.width;
        const newDepth = currentBlock.direction === 'z' ? overlapZ : currentBlock.depth;
        
        currentBlock.mesh.geometry.dispose();
        currentBlock.mesh.material.dispose();
        scene.remove(currentBlock.mesh);
        
        const newX = currentBlock.direction === 'x' ? 
            lastBlock.x + deltaX / 2 : currentPos.x;
        const newZ = currentBlock.direction === 'z' ? 
            lastBlock.z + deltaZ / 2 : currentPos.z;
        
        addBlock(newX, currentPos.y, newZ, newWidth, newDepth, true);
        
        score++;
        document.getElementById('score').textContent = `Score: ${score}`;
        
        camera.position.y = stack.length * BLOCK_SIZE.height + 5;
        camera.lookAt(0, stack.length * BLOCK_SIZE.height, 0);
        
        const nextY = (stack.length) * BLOCK_SIZE.height;
        const nextDirection = currentBlock.direction === 'x' ? 'z' : 'x';
        
        if (nextDirection === 'x') {
            addBlock(-5, nextY, newZ, newWidth, newDepth, false);
        } else {
            addBlock(newX, nextY, -5, newWidth, newDepth, false);
        }
        currentBlock.direction = nextDirection;
        
        speed = Math.min(speed + 0.002, 0.15);
    } else {
        gameOver();
    }
}

// Animation
function animate() {
    animationId = requestAnimationFrame(animate);
    
    if (gameRunning && currentBlock) {
        if (currentBlock.direction === 'x') {
            currentBlock.mesh.position.x += speed * direction;
            if (Math.abs(currentBlock.mesh.position.x) > 5) {
                direction *= -1;
            }
        } else {
            currentBlock.mesh.position.z += speed * direction;
            if (Math.abs(currentBlock.mesh.position.z) > 5) {
                direction *= -1;
            }
        }
    }
    
    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}

// Game Over
function gameOver() {
    gameRunning = false;
    document.getElementById('final-score').textContent = score;
    
    // Vérifier et sauvegarder le nouveau record
    const isNewRecord = score > bestScore;
    if (isNewRecord) {
        bestScore = score;
        saveBestScore();
        updateBestScoreDisplay();
        document.getElementById('new-record').classList.remove('hidden');
    } else {
        document.getElementById('new-record').classList.add('hidden');
    }
    
    document.getElementById('game-over').classList.remove('hidden');
}

// Redémarrer
function restartGame(event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    
    score = 0;
    gameRunning = true;
    
    document.getElementById('score').textContent = 'Score: 0';
    document.getElementById('game-over').classList.add('hidden');
    
    init();
}

window.restartGame = restartGame;

// Redimensionnement
function onWindowResize() {
    if (camera && renderer) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
}

// Support tactile pour mobile
let touchStarted = false;

function handleTouchStart(e) {
    touchStarted = true;
}

function handleTouchEnd(e) {
    if (!gameRunning || !gameStarted) return;
    
    if (e.target && (e.target.tagName === 'BUTTON' || e.target.closest('#game-over') || e.target.closest('#home-menu'))) {
        return;
    }
    
    if (touchStarted) {
        e.preventDefault();
        placeBlock(e);
        touchStarted = false;
    }
}

// Empêcher le zoom sur double tap
let lastTouchEnd = 0;
function preventDoubleTapZoom(e) {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        e.preventDefault();
    }
    lastTouchEnd = now;
}

// Initialisation au chargement
document.addEventListener('DOMContentLoaded', function() {
    loadBestScore();
    createParticles();
    
    // Bouton démarrer
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        startBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            startGame();
        });
    }
    
    // Bouton restart
    const restartBtn = document.getElementById('restart-btn');
    if (restartBtn) {
        restartBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            e.preventDefault();
            restartGame(e);
        });
    }
    
    // Bouton menu
    const menuBtn = document.getElementById('menu-btn');
    if (menuBtn) {
        menuBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            e.preventDefault();
            returnToMenu();
        });
    }
});

// Écouteurs d'événements
window.addEventListener('click', placeBlock);
window.addEventListener('touchstart', handleTouchStart, { passive: false });
window.addEventListener('touchend', handleTouchEnd, { passive: false });
document.addEventListener('touchend', preventDoubleTapZoom, { passive: false });

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameStarted) {
        e.preventDefault();
        placeBlock();
    }
});

window.addEventListener('resize', onWindowResize);
