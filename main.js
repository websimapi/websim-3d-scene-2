import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as CANNON from 'cannon-es';
import CannonDebugger from 'cannon-es-debugger';
import { createNoise2D } from 'simplex-noise';
import config from 'config';

// Globals
let scene, camera, renderer, controls, world, cannonDebugger;
const physicsObjects = []; // To store dynamic objects { mesh, body }
const terrainChunks = new Map(); // To store terrain chunks { mesh, body }
let noise2D; // Noise generator function
let currentCameraChunk = { x: NaN, z: NaN }; // Track camera's current chunk coords

// Physics Materials (defined globally for access across functions)
let defaultMaterial;
let terrainMaterial;

function init() {
    // Scene Setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(config.sceneBackgroundColor);
    scene.fog = new THREE.Fog(config.fogColor, config.fogNear, config.fogFar);

    // Camera Setup
    camera = new THREE.PerspectiveCamera(
        config.cameraFov,
        window.innerWidth / window.innerHeight,
        config.cameraNear,
        config.cameraFar
    );
    camera.position.set(config.cameraInitialPosition.x, config.cameraInitialPosition.y, config.cameraInitialPosition.z);
    camera.lookAt(0, 0, 0); // Look towards the origin initially

    // Renderer Setup
    const canvas = document.getElementById('renderCanvas');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Lighting
    setupLighting();

    // Noise Generator
    noise2D = createNoise2D(Math.random); // Initialize noise with random seed

    // Physics World Setup
    setupPhysics(); // This now uses the global materials

    // Create Initial Objects (Dynamic)
    createSphere();
    createBox();

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = config.orbitControlsDampingFactor;
    controls.enablePan = config.orbitControlsEnablePan;
    // Prevent controls from going below a certain height (e.g., slightly above max terrain height)
    controls.maxPolarAngle = Math.PI / 2.1; // Limit looking down too much
    // controls.target.set(0, 5, 0); // Optional: Set initial target slightly above origin


    // Debug Helpers
    setupDebugHelpers();

    // Handle Window Resize
    window.addEventListener('resize', onWindowResize);

    // Start Animation Loop
    animate();
}

function setupLighting() {
    const ambientLight = new THREE.AmbientLight(config.ambientLightColor, config.ambientLightIntensity);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(config.directionalLightColor, config.directionalLightIntensity);
    directionalLight.position.set(config.directionalLightPosition.x, config.directionalLightPosition.y, config.directionalLightPosition.z);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = config.directionalLightShadowMapSize;
    directionalLight.shadow.mapSize.height = config.directionalLightShadowMapSize;
    // Adjust shadow camera frustum dynamically or use a large enough fixed frustum
    const shadowCamSize = config.chunkSize * (config.viewDistanceChunks * 2 + 1) / 2; // Cover visible chunks
    directionalLight.shadow.camera.near = 1;
    directionalLight.shadow.camera.far = 200; // Increased far plane for higher light source
    directionalLight.shadow.camera.left = -shadowCamSize;
    directionalLight.shadow.camera.right = shadowCamSize;
    directionalLight.shadow.camera.top = shadowCamSize;
    directionalLight.shadow.camera.bottom = -shadowCamSize;
    directionalLight.shadow.bias = -0.001; // Adjust shadow bias to prevent artifacts on terrain
    scene.add(directionalLight);
    scene.add(directionalLight.target); // Keep target at origin or update if needed

     if (config.enableDirectionalLightHelper) {
        const lightHelper = new THREE.DirectionalLightHelper(directionalLight, 10);
        scene.add(lightHelper);
        const shadowCameraHelper = new THREE.CameraHelper(directionalLight.shadow.camera);
        scene.add(shadowCameraHelper);
        // Update helpers if light/shadow camera changes
        // Consider adding these helpers to a separate group for easy management
    }
}

function setupPhysics() {
    world = new CANNON.World({
        gravity: new CANNON.Vec3(config.gravity.x, config.gravity.y, config.gravity.z)
    });
    world.solver.iterations = config.physicsSolverIterations;
    world.allowSleep = true;

    // Define materials (using global variables)
    defaultMaterial = new CANNON.Material('default');
    terrainMaterial = new CANNON.Material('terrain');

    // Contact material between dynamic objects and terrain
    const defaultTerrainContactMaterial = new CANNON.ContactMaterial(
        defaultMaterial,
        terrainMaterial,
        {
            friction: 0.3, // Friction between objects and ground
            restitution: 0.1 // Low bounciness on ground impact
        }
    );
    world.addContactMaterial(defaultTerrainContactMaterial);

    // Contact material between dynamic objects themselves
    const defaultDefaultContactMaterial = new CANNON.ContactMaterial(
        defaultMaterial,
        defaultMaterial,
        {
            friction: 0.1,
            restitution: 0.4 // Bounciness between objects
        }
    );
    world.addContactMaterial(defaultDefaultContactMaterial);

    // Assign the default material to be used by dynamic bodies if not specified
    world.defaultMaterial = defaultMaterial;
    // Note: Terrain bodies will explicitly use terrainMaterial in createTerrainChunk


    if (config.enablePhysicsDebugger) {
        cannonDebugger = CannonDebugger(scene, world, {
            color: 0x00ff00, // Example: Make debugger wireframes green
            scale: 1.01 // Slightly inflate wireframes to avoid z-fighting
        });
    }
}

// --- Terrain Generation ---

function getTerrainHeight(worldX, worldZ) {
    let amplitude = config.terrainMaxHeight;
    let frequency = config.noiseScale;
    let height = 0;

    for (let i = 0; i < config.noiseOctaves; i++) {
        height += noise2D(worldX * frequency, worldZ * frequency) * amplitude;
        amplitude *= config.noisePersistence;
        frequency *= config.noiseLacunarity;
    }
    // Clamp height to avoid extreme values, though simplex noise is usually [-1, 1]
    // return Math.max(0, Math.min(height, config.terrainMaxHeight * 1.5)); // Example clamp
    return height;
}

function generateChunkData(chunkX, chunkZ) {
    const { chunkSize, chunkSegments, terrainMaxHeight } = config;
    const vertices = [];
    const heightData = []; // 2D array for Cannon Heightfield

    const segmentSize = chunkSize / chunkSegments;
    const startX = chunkX * chunkSize;
    const startZ = chunkZ * chunkSize;

    for (let i = 0; i <= chunkSegments; i++) {
        heightData[i] = [];
        const worldZ = startZ + i * segmentSize;
        for (let j = 0; j <= chunkSegments; j++) {
            const worldX = startX + j * segmentSize;
            const height = getTerrainHeight(worldX, worldZ);

            vertices.push(worldX, height, worldZ); // Use world coordinates directly for vertices
            heightData[i][j] = height;
        }
    }
    return { vertices, heightData };
}

function createTerrainChunk(chunkX, chunkZ) {
    const chunkId = `${chunkX}_${chunkZ}`;
    if (terrainChunks.has(chunkId)) return; // Already exists

    const { chunkSize, chunkSegments } = config;
    const { vertices, heightData } = generateChunkData(chunkX, chunkZ);

    // --- Three.js Mesh ---
    const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, chunkSegments, chunkSegments);
    // Apply height data to geometry vertices
    const posAttribute = geometry.attributes.position;
    for (let i = 0; i < posAttribute.count; i++) {
        // Map vertex index back to 2D grid to get height
        const row = Math.floor(i / (chunkSegments + 1));
        const col = i % (chunkSegments + 1);
        // Ensure correct indexing for heightData which might be [row][col] or [col][row] depending on generation logic
        // Our generateChunkData puts Z variation in the outer loop (i), X in the inner (j)
        // PlaneGeometry vertices are ordered row by row (along X first, then Z)
        // So, vertex i corresponds to heightData[row][col] seems correct.
        if (heightData[row] && heightData[row][col] !== undefined) {
             posAttribute.setY(i, heightData[row][col]);
        } else {
            console.warn(`Undefined height data at [${row}][${col}] for vertex ${i}`);
            posAttribute.setY(i, 0); // Default height if data is missing
        }
    }
    geometry.computeVertexNormals(); // Crucial for correct lighting after modifying vertices

    const material = new THREE.MeshStandardMaterial({
        color: config.terrainMaterialColor,
        roughness: config.terrainRoughness,
        metalness: config.terrainMetalness,
        // wireframe: true // Useful for debugging chunk geometry
    });

    const mesh = new THREE.Mesh(geometry, material);
    // Correction: PlaneGeometry is XZ by default if not rotated. Heights are applied to Y.
    // Position the geometry correctly based on chunk coords
    mesh.position.set(chunkX * chunkSize, 0, chunkZ * chunkSize); // Position corner at chunk origin
    mesh.receiveShadow = true;
    mesh.castShadow = true; // Terrain can cast shadows
    scene.add(mesh);


    // --- Cannon.js Heightfield ---
    // Note: Cannon needs height data in a specific format (matrix)
    // And Heightfield assumes vertex data is along its local X and Z axes.
    const heightfieldShape = new CANNON.Heightfield(heightData, {
        elementSize: chunkSize / chunkSegments // Distance between data points
    });

    const body = new CANNON.Body({
        mass: 0, // Static
        material: terrainMaterial // Use the globally defined terrain material directly
    });
    body.addShape(heightfieldShape);
    // Position the heightfield body correctly. Its origin is at the corner.
    body.position.set(chunkX * chunkSize, 0, chunkZ * chunkSize);
    // No rotation needed if height data corresponds to world Y axis.
    // body.quaternion.setFromEuler(-Math.PI / 2, 0, 0); // Don't rotate if Y is height

    world.addBody(body);

    terrainChunks.set(chunkId, { mesh, body, chunkX, chunkZ });
}

function removeTerrainChunk(chunkX, chunkZ) {
    const chunkId = `${chunkX}_${chunkZ}`;
    const chunk = terrainChunks.get(chunkId);
    if (chunk) {
        scene.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        chunk.mesh.material.dispose();
        world.removeBody(chunk.body);
        terrainChunks.delete(chunkId);
    }
}

function updateTerrainChunks() {
    const { chunkSize, viewDistanceChunks } = config;
    const camX = camera.position.x;
    const camZ = camera.position.z;

    const newCameraChunkX = Math.floor(camX / chunkSize);
    const newCameraChunkZ = Math.floor(camZ / chunkSize);

    // Only update chunks if the camera has moved to a new chunk
    if (newCameraChunkX === currentCameraChunk.x && newCameraChunkZ === currentCameraChunk.z) {
        return;
    }

    currentCameraChunk = { x: newCameraChunkX, z: newCameraChunkZ };

    const chunksToKeep = new Set();
    const centerChunkX = currentCameraChunk.x;
    const centerChunkZ = currentCameraChunk.z;

    // Generate/Load necessary chunks
    for (let x = centerChunkX - viewDistanceChunks; x <= centerChunkX + viewDistanceChunks; x++) {
        for (let z = centerChunkZ - viewDistanceChunks; z <= centerChunkZ + viewDistanceChunks; z++) {
            // Optional: Use circular or Manhattan distance check if preferred
            const chunkId = `${x}_${z}`;
            chunksToKeep.add(chunkId);
            if (!terrainChunks.has(chunkId)) {
                createTerrainChunk(x, z);
            }
        }
    }

    // Remove old chunks
    terrainChunks.forEach((chunk, chunkId) => {
        if (!chunksToKeep.has(chunkId)) {
            removeTerrainChunk(chunk.chunkX, chunk.chunkZ);
        }
    });
}

// --- Object Creation (Dynamic) ---

function createSphere() {
    const sphereGeometry = new THREE.SphereGeometry(config.sphereRadius, 32, 32);
    const sphereMaterial = new THREE.MeshStandardMaterial({
        color: config.sphereColor,
        roughness: config.sphereRoughness,
        metalness: config.sphereMetalness
    });
    const sphereMesh = new THREE.Mesh(sphereGeometry, sphereMaterial);
    sphereMesh.position.copy(config.sphereInitialPosition);
    sphereMesh.castShadow = true;
    sphereMesh.receiveShadow = true;
    scene.add(sphereMesh);

    // Physics Body for the Sphere
    const sphereShape = new CANNON.Sphere(config.sphereRadius);
    const sphereBody = new CANNON.Body({
        mass: config.sphereMass,
        shape: sphereShape,
        position: new CANNON.Vec3().copy(config.sphereInitialPosition)
        // Remove explicit material assignment, rely on world.defaultMaterial
        // material: world.materials.find(m => m.name === 'default') // OLD - Removed
    });
    world.addBody(sphereBody);

    physicsObjects.push({ mesh: sphereMesh, body: sphereBody });
}

function createBox() {
    const boxGeometry = new THREE.BoxGeometry(config.boxSize.x, config.boxSize.y, config.boxSize.z);
     const boxMaterial = new THREE.MeshStandardMaterial({
        color: config.boxColor,
        roughness: config.boxRoughness,
        metalness: config.boxMetalness
    });
    const boxMesh = new THREE.Mesh(boxGeometry, boxMaterial);
    boxMesh.position.copy(config.boxInitialPosition);
    boxMesh.castShadow = true;
    boxMesh.receiveShadow = true;
    scene.add(boxMesh);

    // Physics Body for the Box
    const boxShape = new CANNON.Box(new CANNON.Vec3(config.boxSize.x / 2, config.boxSize.y / 2, config.boxSize.z / 2));
    const boxBody = new CANNON.Body({
        mass: config.boxMass,
        shape: boxShape,
        position: new CANNON.Vec3().copy(config.boxInitialPosition)
        // Remove explicit material assignment, rely on world.defaultMaterial
        // material: world.materials.find(m => m.name === 'default') // OLD - Removed
    });
    world.addBody(boxBody);

    physicsObjects.push({ mesh: boxMesh, body: boxBody });
}

function setupDebugHelpers() {
    if (config.enableAxesHelper) {
        const axesHelper = new THREE.AxesHelper(15); // Increased size
        scene.add(axesHelper);
    }
    // Physics debugger is initialized in setupPhysics if enabled
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
}

// Animation Loop
const clock = new THREE.Clock();
let oldElapsedTime = 0;

function animate() {
    requestAnimationFrame(animate);

    const elapsedTime = clock.getElapsedTime();
    const deltaTime = elapsedTime - oldElapsedTime;
    oldElapsedTime = elapsedTime;

    // Update terrain based on camera position
    updateTerrainChunks();

    // Step the physics world
    // Use fixed timestep with maximum sub-steps to avoid instability
    // Pass deltaTime for interpolation if needed, but fixed step is often more stable
    world.step(config.physicsTimeStep, deltaTime, 3); // timeStep, timeSinceLastCalled, maxSubSteps

    // Update visual dynamic objects from physics bodies
    for (const obj of physicsObjects) {
        obj.mesh.position.copy(obj.body.position);
        obj.mesh.quaternion.copy(obj.body.quaternion);

        // Optional: Check if object fell below world, reset its position
        if (obj.mesh.position.y < -50) { // Adjust threshold as needed
            console.log("Object fell below world, resetting.");
            obj.body.position.set(
                config.sphereInitialPosition.x + Math.random() * 4 - 2, // Add some randomness
                config.sphereInitialPosition.y + 10,
                config.sphereInitialPosition.z + Math.random() * 4 - 2
            );
            obj.body.velocity.set(0, 0, 0);
            obj.body.angularVelocity.set(0, 0, 0);
            obj.body.sleepState = CANNON.Body.AWAKE; // Wake up the body
        }
    }

    // Update the Cannon debugger visuals if enabled
    if (config.enablePhysicsDebugger && cannonDebugger) {
       cannonDebugger.update();
    }

    controls.update(); // Required if enableDamping is true
    renderer.render(scene, camera);
}

// Initialize and start the application
init();