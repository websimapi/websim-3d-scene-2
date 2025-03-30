export default {
    // Scene settings
    sceneBackgroundColor: 0x111111,

    // Camera settings
    cameraFov: 75,
    cameraNear: 0.1,
    cameraFar: 1000,
    cameraInitialPosition: { x: 0, y: 5, z: 10 },

    // Light settings
    ambientLightColor: 0xffffff,
    ambientLightIntensity: 0.5,
    directionalLightColor: 0xffffff,
    directionalLightIntensity: 1,
    directionalLightPosition: { x: 5, y: 10, z: 7.5 },

    // Physics settings
    gravity: { x: 0, y: -9.82, z: 0 },
    physicsTimeStep: 1 / 60,

    // Object settings (example)
    objectColor: 0x00ff00,
    objectScale: { x: 1, y: 1, z: 1 },
    objectMass: 1, // Mass for physics simulation
    objectPosition: { x: 0, y: 5, z: 0 } // Initial position
};

export default {
    // Scene settings
    sceneBackgroundColor: 0x1a1a2a, // Dark blue background
    fogNear: 10,
    fogFar: 50,
    fogColor: 0x1a1a2a,

    // Camera settings
    cameraFov: 75,
    cameraNear: 0.1,
    cameraFar: 1000,
    cameraInitialPosition: { x: 0, y: 5, z: 15 }, // Slightly further back

    // Light settings
    ambientLightColor: 0x404040, // Dimmer ambient light
    ambientLightIntensity: 1.0,
    directionalLightColor: 0xffffff,
    directionalLightIntensity: 1.5, // Slightly brighter directional light
    directionalLightPosition: { x: 10, y: 15, z: 10 },
    directionalLightShadowMapSize: 2048, // Higher resolution shadows

    // Physics settings
    gravity: { x: 0, y: -9.82, z: 0 },
    physicsTimeStep: 1 / 60, // 60 FPS
    physicsSolverIterations: 10, // Default solver iterations

    // World settings
    groundColor: 0x555555, // Dark grey ground
    groundRoughness: 0.9,
    groundMetalness: 0.1,
    groundSize: { width: 50, height: 50 },

    // Object settings (example: sphere)
    sphereRadius: 1,
    sphereColor: 0xff4444, // Red sphere
    sphereRoughness: 0.5,
    sphereMetalness: 0.2,
    sphereMass: 1.5, // Slightly heavier sphere
    sphereInitialPosition: { x: 0, y: 8, z: 0 }, // Start higher

    // Object settings (example: box)
    boxSize: { x: 1.5, y: 1.5, z: 1.5 },
    boxColor: 0x44ff44, // Green box
    boxRoughness: 0.7,
    boxMetalness: 0.1,
    boxMass: 1,
    boxInitialPosition: { x: 2, y: 10, z: -1 },

    // Controls settings
    orbitControlsDampingFactor: 0.05,
    orbitControlsEnablePan: true,

    // Debug settings
    enablePhysicsDebugger: false, // Set to true to see physics wireframes
    enableAxesHelper: false, // Set to true to see scene axes
    enableDirectionalLightHelper: false // Set to true to see light direction/shadow frustum
};

