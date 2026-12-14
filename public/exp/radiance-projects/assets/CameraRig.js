import { jt as Vector3, mt as math } from "./three.tsl-DzeAb1E3.js";

export default class CameraRig {
    constructor(camera, settings) {
        this.camera = camera;
        this.settings = settings;
        this.target = new Vector3();
        this.parallax = new Vector3();
        this.frameCenter = new Vector3();
    }

    centerAtHeight(height) {
        const { camera, frameCenter } = this;
        camera.getWorldDirection(frameCenter);
        if (Math.abs(frameCenter.y) < 1e-6) return frameCenter.copy(camera.position);
        return frameCenter.multiplyScalar((height - camera.position.y) / frameCenter.y).add(camera.position);
    }

    update(fov, pointer, delta, projectsCamera, weight = 0, pointerInfluence = 1) {
        const { camera, settings, parallax, target } = this;
        const separate = projectsCamera?.enabled && weight > 0;
        const value = key => separate ? math.lerp(settings[key], projectsCamera[key], weight) : settings[key];

        camera.position.set(value("cameraX"), value("cameraHeight"), value("cameraZ"));
        const strength = value("parallaxStrength") * pointerInfluence;
        const smoothing = value("parallaxSmoothing");
        if (strength === 0) parallax.set(0, 0, 0);
        else {
            parallax.x = math.damp(parallax.x, pointer.x * strength, smoothing, delta);
            parallax.z = math.damp(parallax.z, pointer.y * strength, smoothing, delta);
        }
        target.set(value("targetX"), value("targetY"), value("targetZ")).add(parallax);
        if (camera.position.distanceToSquared(target) < 0.000001) target.y -= 1;
        camera.lookAt(target);
        camera.rotateZ(math.degToRad(value("cameraRoll")));

        const near = value("nearClip");
        const far = value("farClip");
        if (Math.abs(fov - camera.fov) > 0.0001 || near !== camera.near || far !== camera.far) {
            camera.fov = fov;
            camera.near = near;
            camera.far = far;
            camera.updateProjectionMatrix();
        }
    }
}
