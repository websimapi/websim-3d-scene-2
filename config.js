// This configuration object combines settings from the previous versions.
export default {
    // Scene settings
    sceneBackgroundColor: 0x87ceeb, // Sky blue background
    fogNear: 20, // Adjusted fog for potentially larger terrain view
    fogFar: 150,
    fogColor: 0x87ceeb,

    // Camera settings
    cameraFov: 75,
    cameraNear: 0.1,
    cameraFar: 1000,
    cameraInitialPosition: { x: 0, y: 30, z: 50 }, // Start higher to see terrain

    // Light settings
    ambientLightColor: 0x606080, // More ambient light for outdoor feel
    ambientLightIntensity: 0.8,
    directionalLightColor: 0xffffff,
    directionalLightIntensity: 1.2,
    directionalLightPosition: { x: 50, y: 100, z: 50 }, // Higher and further light source
    directionalLightShadowMapSize: 2048,

    // Physics settings
    gravity: { x: 0, y: -9.82, z: 0 },
    physicsTimeStep: 1 / 60,
    physicsSolverIterations: 10,

    // Terrain Settings
    chunkSize: 50, // Width/Depth of a terrain chunk
    chunkSegments: 32, // Number of vertices along width/depth (resolution)
    terrainMaxHeight: 15, // Maximum height variation
    noiseScale: 0.05, // How zoomed in/out the noise pattern is
    noiseOctaves: 4, // Number of noise layers for detail
    noisePersistence: 0.5, // How much each octave contributes
    noiseLacunarity: 2.0, // How much detail increases with each octave
    terrainMaterialColor: 0x55aa55, // Greenish terrain
    terrainRoughness: 0.9,
    terrainMetalness: 0.0,
    viewDistanceChunks: 3, // Render chunks within this distance (Manhattan distance) from camera chunk

    // Object settings (example: sphere) - Adjust Y position to be above terrain
    sphereRadius: 1,
    sphereColor: 0xff4444,
    sphereRoughness: 0.5,
    sphereMetalness: 0.2,
    sphereMass: 1.5,
    sphereInitialPosition: { x: 0, y: 25, z: 0 }, // Start higher above potential terrain height

    // Object settings (example: box) - Adjust Y position
    boxSize: { x: 1.5, y: 1.5, z: 1.5 },
    boxColor: 0x44ff44,
    boxRoughness: 0.7,
    boxMetalness: 0.1,
    boxMass: 1,
    boxInitialPosition: { x: 5, y: 30, z: -5 }, // Start higher

    // Controls settings
    orbitControlsDampingFactor: 0.05,
    orbitControlsEnablePan: true,

    // Debug settings
    enablePhysicsDebugger: false,
    enableAxesHelper: false,
    enableDirectionalLightHelper: false
};