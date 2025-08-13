// Basic Three.js setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Add OrbitControls for camera manipulation
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.25;
controls.enableZoom = true;


// Create a group to hold all the cubies
const rubiksCube = new THREE.Group();
scene.add(rubiksCube);

const cubieSize = 1;
const spacing = 0.1;
const totalCubieSize = cubieSize + spacing;
const dimension = 3;
const offset = (dimension - 1) / 2;

const colors = {
    red: 0xff0000, orange: 0xffa500, white: 0xffffff,
    yellow: 0xffff00, blue: 0x0000ff, green: 0x008000,
    black: 0x1a1a1a,
};

const materials = {
    right: new THREE.MeshBasicMaterial({ color: colors.red }),
    left: new THREE.MeshBasicMaterial({ color: colors.orange }),
    top: new THREE.MeshBasicMaterial({ color: colors.white }),
    bottom: new THREE.MeshBasicMaterial({ color: colors.yellow }),
    front: new THREE.MeshBasicMaterial({ color: colors.blue }),
    back: new THREE.MeshBasicMaterial({ color: colors.green }),
    inside: new THREE.MeshBasicMaterial({ color: colors.black }),
};

const cubies = [];

for (let x = 0; x < dimension; x++) {
    for (let y = 0; y < dimension; y++) {
        for (let z = 0; z < dimension; z++) {
            const cubieX = x - offset;
            const cubieY = y - offset;
            const cubieZ = z - offset;

            if (cubieX === 0 && cubieY === 0 && cubieZ === 0) continue;

            const cubieMaterials = [
                cubieX === 1 ? materials.right : materials.inside,
                cubieX === -1 ? materials.left : materials.inside,
                cubieY === 1 ? materials.top : materials.inside,
                cubieY === -1 ? materials.bottom : materials.inside,
                cubieZ === 1 ? materials.front : materials.inside,
                cubieZ === -1 ? materials.back : materials.inside,
            ];

            const geometry = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
            const cubie = new THREE.Mesh(geometry, cubieMaterials);

            cubie.position.set(
                cubieX * totalCubieSize,
                cubieY * totalCubieSize,
                cubieZ * totalCubieSize
            );

            rubiksCube.add(cubie);
            cubies.push(cubie);
        }
    }
}

camera.position.z = 10;
controls.update();

const pivot = new THREE.Group();
rubiksCube.add(pivot);

function rotateFace(axis, layer, clockwise = true) {
    const cubiesToRotate = cubies.filter(cubie => {
        return Math.abs(cubie.position[axis] - (layer * totalCubieSize)) < 0.01;
    });

    cubiesToRotate.forEach(cubie => pivot.attach(cubie));

    const angle = (Math.PI / 2) * (clockwise ? -1 : 1);
    if (axis === 'x') pivot.rotation.x = angle;
    if (axis === 'y') pivot.rotation.y = angle;
    if (axis === 'z') pivot.rotation.z = angle;

    pivot.updateMatrixWorld();
    cubiesToRotate.forEach(cubie => {
        rubiksCube.attach(cubie);
        cubie.position.x = Math.round(cubie.position.x / totalCubieSize) * totalCubieSize;
        cubie.position.y = Math.round(cubie.position.y / totalCubieSize) * totalCubieSize;
        cubie.position.z = Math.round(cubie.position.z / totalCubieSize) * totalCubieSize;
    });

    pivot.rotation.set(0, 0, 0);
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let intersected, mouseDown = false, startPoint;

renderer.domElement.addEventListener('mousedown', onMouseDown);
renderer.domElement.addEventListener('mousemove', onMouseMove);
renderer.domElement.addEventListener('mouseup', onMouseUp);

function onMouseDown(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cubies);

    if (intersects.length > 0) {
        controls.enabled = false;
        mouseDown = true;
        intersected = intersects[0];
        startPoint = intersects[0].point.clone();
    }
}

function onMouseMove(event) {
    if (!mouseDown) return;
    event.preventDefault();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

function onMouseUp(event) {
    if (!mouseDown) return;

    mouseDown = false;
    controls.enabled = true;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cubies);
    if (intersects.length === 0) return;

    const endPoint = intersects[0].point.clone();
    const dragDirection = endPoint.sub(startPoint);

    if (dragDirection.length() < 0.5) return;

    const faceNormal = intersected.face.normal.clone().transformDirection(intersected.object.matrixWorld).round();

    let mainAxis, rotationAxis, layer, clockwise;

    if (Math.abs(faceNormal.x) > 0.5) mainAxis = 'x';
    else if (Math.abs(faceNormal.y) > 0.5) mainAxis = 'y';
    else mainAxis = 'z';

    const cubiePosition = intersected.object.position;
    const dragOnFace = dragDirection.clone().projectOnPlane(faceNormal);

    if (mainAxis === 'x') {
        rotationAxis = Math.abs(dragOnFace.y) > Math.abs(dragOnFace.z) ? 'z' : 'y';
        layer = Math.round(cubiePosition.x / totalCubieSize);
        if (rotationAxis === 'y') clockwise = (dragOnFace.z > 0) === (faceNormal.x > 0);
        else clockwise = (dragOnFace.y < 0) === (faceNormal.x > 0);
    } else if (mainAxis === 'y') {
        rotationAxis = Math.abs(dragOnFace.x) > Math.abs(dragOnFace.z) ? 'z' : 'x';
        layer = Math.round(cubiePosition.y / totalCubieSize);
        if (rotationAxis === 'x') clockwise = (dragOnFace.z < 0) === (faceNormal.y > 0);
        else clockwise = (dragOnFace.x > 0) === (faceNormal.y > 0);
    } else { // mainAxis === 'z'
        rotationAxis = Math.abs(dragOnFace.x) > Math.abs(dragOnFace.y) ? 'y' : 'x';
        layer = Math.round(cubiePosition.z / totalCubieSize);
        if (rotationAxis === 'x') clockwise = (dragOnFace.y > 0) === (faceNormal.z > 0);
        else clockwise = (dragOnFace.x < 0) === (faceNormal.z > 0);
    }

    rotateFace(rotationAxis, layer, clockwise);
}


function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
});
