// =====================================
// 1. Setup WebGL
// =====================================

// بنجيب الـ Canvas ونفعل WebGL
const canvas = document.getElementById("canvas");
const gl = canvas.getContext("webgl");

// =====================================
// 2. Cube Vertices
// =====================================

// المكعب = 6 أوجه، كل وجه مربع (مثلثين)
// كل وجه عنده: الاتجاه العمودي عليه + اتجاهين على سطحه
const faces = [
    [[0, 0, 1],  [1, 0, 0],  [0, 1, 0]],    // أمام
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],    // خلف
    [[0, 1, 0],  [1, 0, 0],  [0, 0, -1]],   // أعلى
    [[0, -1, 0], [1, 0, 0],  [0, 0, 1]],    // أسفل
    [[1, 0, 0],  [0, 0, -1], [0, 1, 0]],    // يمين
    [[-1, 0, 0], [0, 0, 1],  [0, 1, 0]]     // يسار
];

const positions = [];   // إحداثيات النقط
const normals = [];     // اتجاه كل وجه (للإضاءة)
const indices = [];     // ترتيب النقط لعمل المثلثات

faces.forEach(function (face, i) {
    const n = face[0], u = face[1], v = face[2];

    // 4 نقط لكل وجه
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (corner) {
        for (let k = 0; k < 3; k++) {
            positions.push(0.5 * n[k] + 0.5 * corner[0] * u[k] + 0.5 * corner[1] * v[k]);
            normals.push(n[k]);
        }
    });

    // مثلثين لكل وجه
    const o = i * 4;
    indices.push(o, o + 1, o + 2,   o, o + 2, o + 3);
});

const vertices = new Float32Array(positions);

// =====================================
// 3. Vertex Shader
// =====================================

// بياخد إحداثيات كل نقطة
// ويطبق عليها Transformation Matrix
// وبعدين View (الكاميرا) و Projection (المنظور)
const vertexShaderSource = `
attribute vec3 position;
attribute vec3 normal;

uniform mat4 transform;
uniform mat4 rotationMatrix;
uniform mat4 view;
uniform mat4 projection;

varying vec3 vNormal;

void main() {
    vNormal = mat3(rotationMatrix) * normal;
    gl_Position = projection * view * transform * vec4(position, 1.0);
}
`;

// =====================================
// 4. Fragment Shader
// =====================================

// بيحدد لون كل جزء مع إضاءة بسيطة
const fragmentShaderSource = `
precision mediump float;

varying vec3 vNormal;
uniform vec3 color;

void main() {
    float light = max(dot(normalize(vNormal), normalize(vec3(0.4, 0.8, 0.5))), 0.0);
    gl_FragColor = vec4(color * (0.6 + 0.4 * light), 1.0);
}
`;

// =====================================
// 5. Create Shader Function
// =====================================

// إنشاء Shader وعمل Compile ليه
function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
    }
    return shader;
}

// =====================================
// 6. Create WebGL Program
// =====================================

const vs = createShader(
    gl.VERTEX_SHADER, vertexShaderSource
);

const fs = createShader(
    gl.FRAGMENT_SHADER, fragmentShaderSource
);

// ربط الـ Shaders في Program واحد
const program = gl.createProgram();
gl.attachShader(program, vs);
gl.attachShader(program, fs);
gl.linkProgram(program);
gl.useProgram(program);

// =====================================
// 7. Create Buffer
// =====================================

// إرسال إحداثيات المكعب للـ GPU
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(
    gl.ARRAY_BUFFER,
    vertices,
    gl.STATIC_DRAW
);

// =====================================
// 8. Connect Buffer to Shader
// =====================================

// ربط بيانات المكعب بمتغير position
const position = gl.getAttribLocation(
    program, "position"
);

gl.vertexAttribPointer(
    position, 3, gl.FLOAT, false, 0, 0
);

gl.enableVertexAttribArray(position);

// نفس الفكرة للـ normal (اتجاه الوجه)
const normalBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array(normals),
    gl.STATIC_DRAW
);

const normal = gl.getAttribLocation(
    program, "normal"
);

gl.vertexAttribPointer(
    normal, 3, gl.FLOAT, false, 0, 0
);

gl.enableVertexAttribArray(normal);

// ترتيب النقط لرسم المثلثات
const indexBuffer = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW
);

// بنجيب مكان الـ Matrices والـ Color
const transformLocation = gl.getUniformLocation(
    program, "transform"
);
const rotationLocation = gl.getUniformLocation(
    program, "rotationMatrix"
);
const viewLocation = gl.getUniformLocation(
    program, "view"
);
const projectionLocation = gl.getUniformLocation(
    program, "projection"
);
const colorLocation = gl.getUniformLocation(
    program, "color"
);

// =====================================
// 9. Matrices (Column-major 4x4)
// =====================================

// المصفوفة المحايدة (مفيهاش أي تحويل)
function identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
}

// ضرب مصفوفتين: a × b
function multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
            for (let k = 0; k < 4; k++)
                o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
}

// ضرب عدة مصفوفات ورا بعض
function chain() {
    let m = arguments[0];
    for (let i = 1; i < arguments.length; i++) {
        m = multiply(m, arguments[i]);
    }
    return m;
}

// Translation: تحريك
function translation(tx, ty, tz) {
    const m = identity();
    m[12] = tx;
    m[13] = ty;
    m[14] = tz;
    return m;
}

// Scaling: تغيير الحجم
function scaling(sx, sy, sz) {
    const m = identity();
    m[0] = sx;
    m[5] = sy;
    m[10] = sz;
    return m;
}

// Rotation: تدوير حوالين محور X
function rotationX(angle) {
    const m = identity();
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    m[5] = c;  m[6] = s;
    m[9] = -s; m[10] = c;
    return m;
}

// Rotation: تدوير حوالين محور Y
function rotationY(angle) {
    const m = identity();
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    m[0] = c;  m[2] = -s;
    m[8] = s;  m[10] = c;
    return m;
}

// Rotation: تدوير حوالين محور Z
function rotationZ(angle) {
    const m = identity();
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    m[0] = c;  m[1] = s;
    m[4] = -s; m[5] = c;
    return m;
}

// Projection: منظور ثلاثي الأبعاد
function perspective(fov, aspect, near, far) {
    const m = new Float32Array(16);
    const t = 1 / Math.tan(fov / 2);
    m[0] = t / aspect;
    m[5] = t;
    m[10] = (far + near) / (near - far);
    m[11] = -1;
    m[14] = (2 * far * near) / (near - far);
    return m;
}

// =====================================
// 10. Robot Values & Colors
// =====================================

// مكان الروبوت الحالي والمطلوب
let robotX = 0, robotZ = 0;
let targetX = 0, targetZ = 0;

// اتجاه الروبوت (زاوية الدوران حوالين Y)
let robotYaw = 0, targetYaw = 0;

// حجم الروبوت كله (Scaling)
let robotScale = 1;

// زاوية الرأس
let headAngle = 0;

// رفع الذراعين
let armL = 0, armR = 0;

// ثني الكوعين
let elbowL = 0, elbowR = 0;

// تحريك الرجلين
let legL = 0, legR = 0;

// حالة المشي والتلويح
let walking = false;
let walkTime = 0;
let waveTime = 0;

const WHITE = [0.93, 0.95, 0.96];
const GRAY  = [0.66, 0.69, 0.72];
const DARK  = [0.15, 0.17, 0.19];
const CYAN  = [0.20, 0.84, 0.89];
const FLOOR = [0.22, 0.22, 0.22];

// =====================================
// 11. Draw Functions
// =====================================

// رسم جزء واحد (مكعب): مكانه وحجمه ولونه بالنسبة للأب
function part(parent, p, size, color) {

    // Translation للجزء بالنسبة للأب
    const m = multiply(parent, translation(p[0], p[1], p[2]));

    // Scaling لتحديد حجم الجزء
    const model = multiply(m, scaling(size[0], size[1], size[2]));

    gl.uniformMatrix4fv(rotationLocation, false, m);
    gl.uniformMatrix4fv(transformLocation, false, model);
    gl.uniform3fv(colorLocation, color);
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
}

// رسم الروبوت: الجسم والرأس والعينين والذراعين والرجلين
function drawRobot(animating) {

    // حركة المشي: sw بتتغير بين -0.45 و 0.45
    const sw = animating ? Math.sin(walkTime * 10) * 0.45 : 0;

    // الروبوت ينزل شوية لما رجليه تتفتح (بيتناسب مع الحجم)
    const bob = -2.4 * (1 - Math.cos(sw)) * robotScale;

    // الجذر: كل أجزاء الروبوت بتتحرك وبتكبر معاه
    const root = chain(
        translation(robotX, bob, robotZ),
        rotationY(robotYaw),
        scaling(robotScale, robotScale, robotScale)
    );

    // ---------- الحوض والجسم ----------
    part(root, [0, 2.9, 0],  [1.05, 0.4, 0.62], WHITE);
    part(root, [0, 2.78, 0], [1.1, 0.05, 0.66], CYAN);
    part(root, [0, 3.2, 0],  [0.25, 0.3, 0.25], DARK);
    part(root, [0, 3.95, 0], [1.3, 1.2, 0.8], WHITE);
    part(root, [-0.3, 4.05, 0.41], [0.36, 0.36, 0.04], CYAN);
    part(root, [-0.3, 4.05, 0.43], [0.24, 0.24, 0.04], DARK);
    part(root, [0, 4.7, 0],  [0.2, 0.3, 0.2], DARK);

    // ---------- الرأس: بيلف حوالين الرقبة ----------
    const head = chain(
        root,
        translation(0, 4.85, 0),
        rotationY(headAngle)
    );
    part(head, [0, 0.4, 0],        [0.95, 0.85, 0.9], WHITE);
    part(head, [0, 0.45, 0.46],    [0.8, 0.32, 0.04], DARK);
    part(head, [-0.22, 0.45, 0.48], [0.2, 0.1, 0.04], CYAN);   // العين اليسرى
    part(head, [0.22, 0.45, 0.48],  [0.2, 0.1, 0.04], CYAN);   // العين اليمنى
    part(head, [-0.5, 0.35, 0],    [0.06, 0.5, 0.5], GRAY);
    part(head, [0.5, 0.35, 0],     [0.06, 0.5, 0.5], GRAY);
    part(head, [0, 0.87, 0],       [0.5, 0.06, 0.5], GRAY);

    // ---------- الذراعان: كتف + كوع + يد ----------
    [-1, 1].forEach(function (side) {
        const isRight = side === 1;
        let lift = isRight ? armR : armL;
        const bend = isRight ? elbowR : elbowL;
        let swing = -side * sw * 0.8;

        // التلويح باليد اليمنى
        if (isRight && waveTime > 0) {
            lift = 2.4 + Math.sin(waveTime * 10) * 0.4;
            swing = 0;
        }

        // الكتف: Translation ثم Rotation
        const shoulder = translation(side * 0.95, 4.35, 0);
        const shoulderM = multiply(root, shoulder);
        part(shoulderM, [0, 0, 0], [0.42, 0.42, 0.46], GRAY);

        // الذراع العلوية: بتلف حوالين الكتف
        const upper = chain(
            shoulderM,
            rotationZ(side * lift),
            rotationX(swing)
        );
        part(upper, [0, -0.45, 0], [0.28, 0.9, 0.3], WHITE);
        part(upper, [0, -0.15, 0], [0.32, 0.05, 0.34], CYAN);

        // الساعد: بيلف حوالين الكوع
        const elbow = chain(
            upper,
            translation(0, -0.9, 0),
            rotationX(-bend)
        );
        part(elbow, [0, 0, 0],     [0.24, 0.24, 0.28], GRAY);
        part(elbow, [0, -0.4, 0],  [0.25, 0.8, 0.27], WHITE);
        part(elbow, [0, -0.12, 0], [0.29, 0.05, 0.31], CYAN);

        // اليد
        const wrist = chain(elbow, translation(0, -0.8, 0));
        part(wrist, [0, -0.17, 0], [0.2, 0.34, 0.3], WHITE);
    });

    // ---------- الرجلان: ورك + ركبة + قدم ----------
    [-1, 1].forEach(function (side) {
        const manual = side === -1 ? legL : legR;
        const a = -manual + side * sw;

        // ثني الركبة وقت المشي
        const kb = Math.max(0, side * sw) * 1.4;

        // الفخذ: بيلف حوالين الورك
        const hip = chain(
            root,
            translation(side * 0.4, 2.8, 0),
            rotationX(a)
        );
        part(hip, [0, -0.6, 0], [0.38, 1.2, 0.4], WHITE);
        part(hip, [0, -0.3, 0], [0.42, 0.05, 0.44], CYAN);

        // الساق: بتلف حوالين الركبة
        const knee = chain(
            hip,
            translation(0, -1.2, 0),
            rotationX(kb)
        );
        part(knee, [0, 0, 0],     [0.3, 0.3, 0.42], GRAY);
        part(knee, [0, -0.6, 0],  [0.32, 1.2, 0.34], WHITE);
        part(knee, [0, -0.95, 0], [0.36, 0.05, 0.38], CYAN);

        // القدم: بتفضل مفرودة على الأرض
        const foot = chain(
            knee,
            translation(0, -1.2, 0),
            rotationX(-(a + kb))
        );
        part(foot, [0, -0.11, 0.2], [0.4, 0.22, 0.8], WHITE);
    });
}

function draw(animating) {

    // تحديد مساحة الرسم
    gl.viewport(0, 0, canvas.width, canvas.height);

    // لون الخلفية فاتح
    gl.clearColor(0.96, 0.98, 0.99, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // الأرضية وخط سماوي على حافتها
    part(identity(), [0, 0.08, 4],    [40, 0.2, 40], FLOOR);
    part(identity(), [0, 0.19, -16],  [40, 0.04, 0.1], CYAN);

    // الروبوت
    drawRobot(animating);
}

// =====================================
// 12. Buttons Functions
// =====================================

// دالة مساعدة: تغيير قيمة مع تحديد أقل وأكبر قيمة
function limit(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

// ---------- تحريك الروبوت كله ----------
function moveLeft() {
    targetX = limit(targetX - 1, -6, 6);
    targetYaw = -Math.PI / 2;
}

function moveRight() {
    targetX = limit(targetX + 1, -6, 6);
    targetYaw = Math.PI / 2;
}

function moveForward() {
    targetZ = limit(targetZ + 1, -6, 5);
    targetYaw = 0;
}

function moveBackward() {
    targetZ = limit(targetZ - 1, -6, 5);
    targetYaw = Math.PI;
}

// ---------- التلويح ----------
function wave() {
    waveTime = 2.5;
}

// ---------- الرأس ----------
function headLeft()  { headAngle = limit(headAngle - 0.25, -1.2, 1.2); }
function headRight() { headAngle = limit(headAngle + 0.25, -1.2, 1.2); }

// ---------- الذراعان فوق وتحت ----------
function leftArmUp()    { armL = limit(armL + 0.25, 0, 3.1); }
function leftArmDown()  { armL = limit(armL - 0.25, 0, 3.1); }
function rightArmUp()   { armR = limit(armR + 0.25, 0, 3.1); }
function rightArmDown() { armR = limit(armR - 0.25, 0, 3.1); }

// ---------- الكوعان ----------
function leftElbowPlus()   { elbowL = limit(elbowL + 0.25, 0, 2.3); }
function leftElbowMinus()  { elbowL = limit(elbowL - 0.25, 0, 2.3); }
function rightElbowPlus()  { elbowR = limit(elbowR + 0.25, 0, 2.3); }
function rightElbowMinus() { elbowR = limit(elbowR - 0.25, 0, 2.3); }

// ---------- الرجلان ----------
function leftLegPlus()   { legL = limit(legL + 0.15, -0.9, 0.9); }
function leftLegMinus()  { legL = limit(legL - 0.15, -0.9, 0.9); }
function rightLegPlus()  { legR = limit(legR + 0.15, -0.9, 0.9); }
function rightLegMinus() { legR = limit(legR - 0.15, -0.9, 0.9); }

// ---------- الحجم (Scaling) ----------
function scaleUp()   { robotScale = limit(robotScale + 0.1, 0.5, 1.3); }
function scaleDown() { robotScale = limit(robotScale - 0.1, 0.5, 1.3); }

// ---------- المشي: تشغيل وإيقاف ----------
function toggleWalk() {
    walking = !walking;
}

// ---------- إرجاع الروبوت لوضعه الأساسي ----------
function resetRobot() {
    robotX = robotZ = targetX = targetZ = 0;
    robotYaw = targetYaw = 0;
    robotScale = 1;
    headAngle = 0;
    armL = armR = 0;
    elbowL = elbowR = 0;
    legL = legR = 0;
    walking = false;
    walkTime = 0;
    waveTime = 0;
}

// =====================================
// 13. Camera & Animation Loop
// =====================================

gl.enable(gl.DEPTH_TEST);

// Projection: المنظور ثلاثي الأبعاد
gl.uniformMatrix4fv(
    projectionLocation,
    false,
    perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100)
);

// الكاميرا: بعيدة ومائلة قليلاً
gl.uniformMatrix4fv(
    viewLocation,
    false,
    chain(translation(0, -2.6, -14), rotationX(0.22), rotationY(-0.5))
);

let last = performance.now();

function animate(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const k = Math.min(1, dt * 5);

    // حركة ناعمة نحو المكان والاتجاه المطلوب
    robotX += (targetX - robotX) * k;
    robotZ += (targetZ - robotZ) * k;

    const diff = Math.atan2(
        Math.sin(targetYaw - robotYaw),
        Math.cos(targetYaw - robotYaw)
    );
    robotYaw += diff * Math.min(1, dt * 8);

    // الروبوت بيتحرك لو لسه مش وصل للمكان المطلوب
    const moving = Math.hypot(targetX - robotX, targetZ - robotZ) > 0.03;
    const animating = moving || walking;

    if (animating) walkTime += dt;
    if (waveTime > 0) waveTime = Math.max(0, waveTime - dt);

    draw(animating);
    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);