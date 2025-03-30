import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as CANNON from 'cannon-es';
import config from 'config';
import CannonDebugger from 'three/addons/physics/CannonDebugger.js'; // Corrected import path for CannonDebugger

// Scene Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(config.sceneBackgroundColor);

// Camera Setup
const camera = new THREE.PerspectiveCamera(
    config.cameraFov,
    window.innerWidth / window.innerHeight,
    config.cameraNear,
    config.cameraFar
);
camera.position.set(config.cameraInitialPosition.x, config.cameraInitialPosition.y, config.cameraInitialPosition.z);

// Renderer Setup
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('renderCanvas'), antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true; // Enable shadows

// Lighting
const ambientLight = new THREE.AmbientLight(config.ambientLightColor, config.ambientLightIntensity);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(config.directionalLightColor, config.directionalLightIntensity);
directionalLight.position.set(config.directionalLightPosition.x, config.directionalLightPosition.y, config.directionalLightPosition.z);
directionalLight.castShadow = true; // Enable shadow casting
// Configure shadow properties for better quality
directionalLight.shadow.mapSize.width = 1024;
directionalLight.shadow.mapSize.height = 1024;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 50;
directionalLight.shadow.camera.left = -10;
directionalLight.shadow.camera.right = 10;
directionalLight.shadow.camera.top = 10;
directionalLight.shadow.camera.bottom = -10;

scene.add(directionalLight);
// Optional: Add a light helper for debugging
// const lightHelper = new THREE.DirectionalLightHelper(directionalLight, 5);
// scene.add(lightHelper);
// const shadowCameraHelper = new THREE.CameraHelper(directionalLight.shadow.camera);
// scene.add(shadowCameraHelper);


// Physics World Setup
const world = new CANNON.World({
    gravity: new CANNON.Vec3(config.gravity.x, config.gravity.y, config.gravity.z)
});
const cannonDebugger = new CannonDebugger(scene, world, {}); // Initialize debugger

// Example Object: A Sphere
const sphereGeometry = new THREE.SphereGeometry(config.objectScale.x, 32, 32); // Use config for scale
const sphereMaterial = new THREE.MeshStandardMaterial({ color: config.objectColor, metalness: 0.3, roughness: 0.4 });
const sphereMesh = new THREE.Mesh(sphereGeometry, sphereMaterial);
sphereMesh.position.set(config.objectPosition.x, config.objectPosition.y, config.objectPosition.z); // Use config for position
sphereMesh.castShadow = true;
sphereMesh.receiveShadow = true;
scene.add(sphereMesh);

// Physics Body for the Sphere
const sphereShape = new CANNON.Sphere(config.objectScale.x);
const sphereBody = new CANNON.Body({
    mass: config.objectMass, // Use config for mass
    shape: sphereShape,
    position: new CANNON.Vec3(config.objectPosition.x, config.objectPosition.y, config.objectPosition.z)
});
world.addBody(sphereBody);

// Example Object: A Ground Plane
const groundGeometry = new THREE.PlaneGeometry(20, 20);
const groundMaterial = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, side: THREE.DoubleSide, metalness: 0.1, roughness: 0.8 });
const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
groundMesh.rotation.x = -Math.PI / 2; // Rotate to be horizontal
groundMesh.receiveShadow = true; // Allow ground to receive shadows
scene.add(groundMesh);

// Physics Body for the Ground Plane
const groundShape = new CANNON.Plane();
const groundBody = new CANNON.Body({ mass: 0 }); // Mass 0 makes it static
groundBody.addShape(groundShape);
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0); // Rotate physics body to match mesh
world.addBody(groundBody);


// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // Smooth camera movement

// Handle Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation Loop
function animate() {
    requestAnimationFrame(animate);

    // Step the physics world
    world.step(config.physicsTimeStep);

    // Update the sphere's mesh position and rotation from the physics body
    sphereMesh.position.copy(sphereBody.position);
    sphereMesh.quaternion.copy(sphereBody.quaternion);

    // Update the Cannon debugger visuals
    // cannonDebugger.update(); // Uncomment to see physics wireframes

    controls.update(); // Required if enableDamping is true
    renderer.render(scene, camera);
}

animate();

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as CANNON from 'cannon-es';
import CannonDebugger from 'cannon-es-debugger';
import config from 'config';

// Globals
let scene, camera, renderer, controls, world, cannonDebugger;
const physicsObjects = []; // To store objects needing physics updates { mesh, body }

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

    // Renderer Setup
    const canvas = document.getElementById('renderCanvas');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio); // For sharper rendering on high DPI screens
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Softer shadows

    // Lighting
    setupLighting();

    // Physics World Setup
    setupPhysics();

    // Create Objects
    createGround();
    createSphere();
    createBox(); // Add another object

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = config.orbitControlsDampingFactor;
    controls.enablePan = config.orbitControlsEnablePan;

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
    // Adjust shadow camera frustum for better shadow quality within the expected scene bounds
    directionalLight.shadow.camera.near = 1;
    directionalLight.shadow.camera.far = 50;
    directionalLight.shadow.camera.left = -config.groundSize.width / 2;
    directionalLight.shadow.camera.right = config.groundSize.width / 2;
    directionalLight.shadow.camera.top = config.groundSize.height / 2;
    directionalLight.shadow.camera.bottom = -config.groundSize.height / 2;
    scene.add(directionalLight);
    scene.add(directionalLight.target); // Ensure target is added if modified later

     if (config.enableDirectionalLightHelper) {
        const lightHelper = new THREE.DirectionalLightHelper(directionalLight, 5);
        scene.add(lightHelper);
        const shadowCameraHelper = new THREE.CameraHelper(directionalLight.shadow.camera);
        scene.add(shadowCameraHelper);
    }
}

function setupPhysics() {
    world = new CANNON.World({
        gravity: new CANNON.Vec3(config.gravity.x, config.gravity.y, config.gravity.z)
    });
    world.solver.iterations = config.physicsSolverIterations;
    world.allowSleep = true; // Allow inactive bodies to sleep for performance

    // Optional: Improved contact material properties (example: ground friction)
    const defaultMaterial = new CANNON.Material('default');
    const defaultContactMaterial = new CANNON.ContactMaterial(
        defaultMaterial,
        defaultMaterial,
        {
            friction: 0.1, // Low friction
            restitution: 0.3 // Slight bounciness
        }
    );
    world.addContactMaterial(defaultContactMaterial);
    world.defaultContactMaterial = defaultContactMaterial;


    if (config.enablePhysicsDebugger) {
        cannonDebugger = CannonDebugger(scene, world, {});
    }
}

function createGround() {
    const groundGeometry = new THREE.PlaneGeometry(config.groundSize.width, config.groundSize.height);
    const groundMaterial = new THREE.MeshStandardMaterial({
        color: config.groundColor,
        roughness: config.groundRoughness,
        metalness: config.groundMetalness,
        side: THREE.DoubleSide
    });
    const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
    groundMesh.rotation.x = -Math.PI / 2; // Rotate to be horizontal
    groundMesh.position.y = 0; // Position at y=0
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Physics Body for the Ground Plane
    const groundShape = new CANNON.Plane();
    const groundBody = new CANNON.Body({
        mass: 0, // Mass 0 makes it static
        shape: groundShape,
        material: world.defaultContactMaterial // Use the defined material
    });
    // No need to set position for an infinite plane, rotation aligns it
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(groundBody);
}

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
        position: new CANNON.Vec3().copy(config.sphereInitialPosition),
        material: world.defaultContactMaterial // Use the defined material
    });
    world.addBody(sphereBody);

    // Add to physics update list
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
        position: new CANNON.Vec3().copy(config.boxInitialPosition),
        material: world.defaultContactMaterial // Use the defined material
    });
    world.addBody(boxBody);

    // Add to physics update list
    physicsObjects.push({ mesh: boxMesh, body: boxBody });
}


function setupDebugHelpers() {
    if (config.enableAxesHelper) {
        const axesHelper = new THREE.AxesHelper(5); // Length of axes lines
        scene.add(axesHelper);
    }
    // Physics debugger is initialized in setupPhysics if enabled
}


function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio); // Ensure pixel ratio is updated
}

// Animation Loop
const clock = new THREE.Clock();
let oldElapsedTime = 0;

function animate() {
    requestAnimationFrame(animate);

    const elapsedTime = clock.getElapsedTime();
    const deltaTime = elapsedTime - oldElapsedTime;
    oldElapsedTime = elapsedTime;

    // Step the physics world
    // Use fixed timestep with maximum sub-steps to avoid instability
    world.step(config.physicsTimeStep, deltaTime, 3); // timeStep, timeSinceLastCalled, maxSubSteps

    // Update visual objects from physics bodies
    for (const obj of physicsObjects) {
        obj.mesh.position.copy(obj.body.position);
        obj.mesh.quaternion.copy(obj.body.quaternion);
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

