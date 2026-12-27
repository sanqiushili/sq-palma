// SQ-Palma Main Layout Script (AnimaScript + GPU Canvas + ViewModel)
import { Layout, Context } from "rive/host";
import { Renderer } from "rive/renderer";
import { Mat2D } from "rive/mat2d";
import { BlendMode } from "rive/paint";
import { Image, ImageSampler, ImageWrap, ImageFilter } from "rive/image";
import { Color } from "rive/color";
import { PointerEvent } from "rive/events";
import {
    PropertyBoolean,
    PropertyColor,
    PropertyEnum,
    PropertyNumber,
} from "rive/data";
import {
    GPUBindGroup,
    GPUBindGroupSampler,
    GPUBindGroupTexture,
    GPUBindGroupUBO,
    GPUBlendState,
    GPUBuffer,
    GPUCanvas,
    GPUColorAttachment,
    GPUColorTargetDesc,
    GPUDepthStencilDesc,
    GPUPassDesc,
    GPUPipeline,
    GPUPipelineDesc,
    GPUSampler,
    GPUTexture,
    GPUTextureDesc,
    GPUTextureView,
    GPUVertexAttribute,
    GPUVertexBufferLayout,
} from "rive/gpu";
import {
    BlendFactor,
    BlendOp,
    BufferUsage,
    CompareFunction,
    CullMode,
    FaceWinding,
    IndexFormat,
    LoadOp,
    PrimitiveTopology,
    StoreOp,
    TextureFormat,
    VertexFormat,
    Filter,
    WrapMode,
} from "rive/gpu_enums";
import { HandAssetData, loadHandAsset } from "./hbin_loader";
import { SkeletonSolver } from "./skeleton_solver";
import { mat4FromRotationYX, mat4LookAt, mat4Multiply, mat4PerspectiveZO } from "./math3d";

const UBO_FLOATS: i32 = 48 + 24 * 16; // 432 floats = 1728 bytes
const UBO_BYTES: u32 = <u32>(UBO_FLOATS * 4);

function stateEnumToIndex(name: string): i32 {
    if (name == "idle") return 0;
    if (name == "listening") return 1;
    if (name == "thinking") return 2;
    if (name == "searching") return 3;
    if (name == "tool") return 4;
    if (name == "streaming") return 5;
    if (name == "approval") return 6;
    if (name == "done") return 7;
    if (name == "error") return 8;
    if (name == "queued") return 9;
    return 0;
}

function materialEnumToIndex(name: string): i32 {
    if (name == "thermal") return 0;
    if (name == "frosted") return 1;
    if (name == "metal") return 2;
    if (name == "plasticine") return 3;
    if (name == "candy") return 4;
    if (name == "glitter") return 5;
    if (name == "membrane") return 6;
    if (name == "quicksand") return 7;
    if (name == "cathode") return 8;
    if (name == "titanium") return 9;
    if (name == "clay") return 10;
    if (name == "aurora") return 11;
    if (name == "sunset") return 12;
    if (name == "squish") return 13;
    if (name == "toon") return 14;
    return 0;
}

function hexNibble(code: i32): i32 {
    if (code >= 48 && code <= 57) return code - 48; // '0'..'9'
    if (code >= 65 && code <= 70) return code - 55; // 'A'..'F'
    if (code >= 97 && code <= 102) return code - 87; // 'a'..'f'
    return -1;
}

function parseHexColor(hex: string): Color {
    let start: i32 = 0;
    if (hex.length > 0 && hex.charCodeAt(0) == 35) {
        start = 1;
    }
    if (hex.length - start != 6) {
        return 0xFFFF4524;
    }
    let val: u32 = 0xFF000000;
    for (let i: i32 = 0; i < 6; i++) {
        let nib = hexNibble(hex.charCodeAt(start + i));
        if (nib < 0) {
            return 0xFFFF4524;
        }
        val = (val << 4) | <u32>nib;
    }
    return val;
}

export class PalmaHand extends Layout {
    context: Context? = null;
    // ViewModel properties
    vmState: PropertyEnum? = null;
    vmMaterial: PropertyEnum? = null;
    vmColor: PropertyColor? = null;
    vmIntensity: PropertyNumber? = null;
    vmPointerX: PropertyNumber? = null;
    vmPointerY: PropertyNumber? = null;
    vmCompact: PropertyBoolean? = null;
    vmLoopOneShot: PropertyBoolean? = null;

    // 3D asset & solver
    asset: HandAssetData? = null;
    solver: SkeletonSolver? = null;

    // GPU resources (created once, reused every frame)
    canvas: GPUCanvas? = null;
    depthTex: GPUTexture? = null;
    depthView: GPUTextureView? = null;
    msaaTex: GPUTexture? = null;
    msaaView: GPUTextureView? = null;
    sampleCount: u32 = 1;

    vertexBuf: GPUBuffer? = null;
    indexBuf: GPUBuffer? = null;
    uniformBuf: GPUBuffer? = null;
    pipeline: GPUPipeline? = null;
    bindGroup: GPUBindGroup? = null;
    ringPipeline: GPUPipeline? = null;
    ringBindGroup: GPUBindGroup? = null;
    matcapImg: Image? = null;
    metalMatcapImg: Image? = null;
    fallbackImg: Image? = null;
    matcapSampler: GPUSampler? = null;
    matcapBound: bool = false;
    metalMatcapBound: bool = false;

    passDesc: GPUPassDesc = new GPUPassDesc();
    colorAttach: GPUColorAttachment = new GPUColorAttachment();
    sampler: ImageSampler = ImageSampler(ImageWrap.clamp, ImageWrap.clamp, ImageFilter.bilinear);

    // Uniform staging buffer
    uboData: Float32Array = new Float32Array(UBO_FLOATS);
    viewMat: Float32Array = new Float32Array(16);
    projMat: Float32Array = new Float32Array(16);

    // Layout & animation state
    width: f64 = 512;
    height: f64 = 512;
    scale: f64 = 1;
    pixelW: u32 = 0;
    pixelH: u32 = 0;

    elapsed: f32 = 0.0;
    statePhase: f32 = 0.0;
    smoothPtrX: f32 = 0.0;
    smoothPtrY: f32 = 0.0;
    smoothIntensity: f32 = 0.65;
    pulse: f32 = 0.0;
    listeningAlpha: f32 = 0.0;
    lastStateIdx: i32 = 0;
    ready: bool = false;
    // Optional CLI screenshot overrides (--arg state=... --arg material=... --arg t=... --arg color=...)
    argState: string? = null;
    argMaterial: string? = null;
    argColor: string? = null;
    argTime: f32 = -1.0;

    override init(context: Context): bool {
        this.context = context;
        this.argState = context.arg("state");
        this.argMaterial = context.arg("material");
        this.argColor = context.arg("color");
        let tArg = context.arg("t");
        if (tArg != null) {
            this.argTime = <f32>F64.parseFloat(tArg);
        }

        let vm = context.viewModel();
        if (vm != null) {
            this.vmState = vm.getEnum("state");
            this.vmMaterial = vm.getEnum("material");
            this.vmColor = vm.getColor("primaryColor");
            this.vmIntensity = vm.getNumber("intensity");
            this.vmPointerX = vm.getNumber("pointerX");
            this.vmPointerY = vm.getNumber("pointerY");
            this.vmCompact = vm.getBoolean("compactMode");
            this.vmLoopOneShot = vm.getBoolean("loopOneShot");
        }

        let blob = context.blob("hand");
        if (blob == null) {
            context.log("SQ-Palma: missing blob asset 'hand'");
            return false;
        }
        let asset = loadHandAsset(blob);
        if (!asset.valid) {
            context.log("SQ-Palma: failed to parse hand.hbin");
            return false;
        }
        this.asset = asset;
        this.solver = new SkeletonSolver(asset);

        let shader = context.shader("shaders/hand");
        if (shader == null) {
            context.log("SQ-Palma: missing shader 'shaders/hand'");
            return false;
        }

        let canvas = context.gpuCanvas(512, 512);
        if (canvas == null) {
            context.log("SQ-Palma: gpuCanvas unavailable");
            return false;
        }
        this.canvas = canvas;

        let features = context.features();
        this.sampleCount = features.maxSamples >= 4 ? 4 : 1;

        // Upload static vertex & index buffers once (dstOffset, data, srcOffset, byteCount)
        let vb = new GPUBuffer(BufferUsage.vertex, asset.meshByteLength);
        vb.update(0, asset.rawBytes, asset.meshOffset, asset.meshByteLength);
        this.vertexBuf = vb;

        let ib = new GPUBuffer(BufferUsage.index, asset.indexByteLength);
        ib.update(0, asset.rawBytes, asset.indexOffset, asset.indexByteLength);
        this.indexBuf = ib;

        let ubo = new GPUBuffer(BufferUsage.uniform, UBO_BYTES);
        this.uniformBuf = ubo;

        // Vertex layout: 36 bytes interleaved
        let vLayout = new GPUVertexBufferLayout();
        vLayout.stride = 36;
        vLayout.attributes = [
            new GPUVertexAttribute(VertexFormat.float3, 0, 0),
            new GPUVertexAttribute(VertexFormat.float3, 1, 12),
            new GPUVertexAttribute(VertexFormat.uint8x4, 2, 24),
            new GPUVertexAttribute(VertexFormat.unorm8x4, 3, 28),
            new GPUVertexAttribute(VertexFormat.unorm8x4, 4, 32),
        ];

        // Premultiplied alpha blending so transparent wrist fade composites cleanly
        let blend = new GPUBlendState();
        blend.srcColor = BlendFactor.one;
        blend.dstColor = BlendFactor.oneMinusSrcAlpha;
        blend.colorOp = BlendOp.add;
        blend.srcAlpha = BlendFactor.one;
        blend.dstAlpha = BlendFactor.oneMinusSrcAlpha;
        blend.alphaOp = BlendOp.add;

        let colorTarget = new GPUColorTargetDesc();
        colorTarget.format = <TextureFormat>canvas.format;
        colorTarget.blend = blend;

        let depth = new GPUDepthStencilDesc();
        depth.format = TextureFormat.depth32float;
        depth.compare = CompareFunction.lessEqual;
        depth.write = true;

        let pDesc = new GPUPipelineDesc();
        pDesc.vertexModule = shader;
        pDesc.vertexEntryPoint = "vs_main";
        pDesc.fragmentModule = shader;
        pDesc.fragmentEntryPoint = "fs_main";
        pDesc.vertexBuffers = [vLayout];
        pDesc.colorTargets = [colorTarget];
        pDesc.depthStencil = depth;
        pDesc.topology = PrimitiveTopology.triangleList;
        pDesc.cullMode = CullMode.back;
        pDesc.winding = FaceWinding.counterClockwise;
        pDesc.sampleCount = this.sampleCount;

        let pipeline = new GPUPipeline(pDesc);
        this.pipeline = pipeline;

        let ringDepth = new GPUDepthStencilDesc();
        ringDepth.format = TextureFormat.depth32float;
        ringDepth.compare = CompareFunction.always;
        ringDepth.write = false;

        let ringDesc = new GPUPipelineDesc();
        ringDesc.vertexModule = shader;
        ringDesc.vertexEntryPoint = "vs_ring";
        ringDesc.fragmentModule = shader;
        ringDesc.fragmentEntryPoint = "fs_ring";
        ringDesc.vertexBuffers = [];
        ringDesc.colorTargets = [colorTarget];
        ringDesc.depthStencil = ringDepth;
        ringDesc.topology = PrimitiveTopology.triangleList;
        ringDesc.cullMode = CullMode.none;
        ringDesc.winding = FaceWinding.counterClockwise;
        ringDesc.sampleCount = this.sampleCount;

        let ringPipeline = new GPUPipeline(ringDesc);
        this.ringPipeline = ringPipeline;
        this.ringBindGroup = new GPUBindGroup(
            ringPipeline.getBindGroupLayout(0),
            [new GPUBindGroupUBO(0, ubo, 0, UBO_BYTES)],
            [],
            [],
        );

        let mcSampler = new GPUSampler(
            Filter.linear,
            Filter.linear,
            Filter.linear,
            WrapMode.clampToEdge,
            WrapMode.clampToEdge,
        );
        this.matcapSampler = mcSampler;

        // Load baked Cycles SSS Matcap; on web runtimes width==0 during init(), so bind a 1x1 cream
        // fallback image first and swap seamlessly once matcapImg finishes decoding.
        let mcImg = context.image("matcap_clay");
        this.matcapImg = mcImg;
        let metalImg = context.image("matcap_metal");
        this.metalMatcapImg = metalImg;

        let fbPixels = new ArrayBuffer(4);
        // Little-endian ABGR bytes for RGBA (245, 226, 223, 255)
        store<u32>(changetype<usize>(fbPixels), 0xFFDFE2F5);
        let fbImg = Image.fromPixels(1, 1, fbPixels);
        this.fallbackImg = fbImg;

        let initView: GPUTextureView? = null;
        if (mcImg != null && mcImg.width > 0) {
            let v = mcImg.view();
            if (v != null) {
                initView = v;
                this.matcapBound = true;
            }
        }
        if (initView == null && fbImg != null) {
            initView = fbImg.view();
        }
        let initMetalView: GPUTextureView? = null;
        if (metalImg != null && metalImg.width > 0) {
            let mv = metalImg.view();
            if (mv != null) {
                initMetalView = mv;
                this.metalMatcapBound = true;
            }
        }
        if (initMetalView == null && fbImg != null) {
            initMetalView = fbImg.view();
        }
        if (initView == null || initMetalView == null) {
            context.log("SQ-Palma: matcap texture view unavailable");
            return false;
        }

        this.bindGroup = new GPUBindGroup(
            pipeline.getBindGroupLayout(0),
            [new GPUBindGroupUBO(0, ubo, 0, UBO_BYTES)],
            [
                new GPUBindGroupTexture(1, initView!),
                new GPUBindGroupTexture(3, initMetalView!),
            ],
            [new GPUBindGroupSampler(2, mcSampler)],
        );

        this.colorAttach.loadOp = LoadOp.clear;
        this.colorAttach.clearR = 0.0;
        this.colorAttach.clearG = 0.0;
        this.colorAttach.clearB = 0.0;
        this.colorAttach.clearA = 0.0;

        this.passDesc.depthLoadOp = LoadOp.clear;
        this.passDesc.depthStoreOp = StoreOp.discard;
        this.passDesc.depthClearValue = 1.0;

        this.allocateTargets(512, 512);
        this.ready = true;
        // Synchronize initial state & evaluate pose immediately so frame 0 (and --screenshot)
        // renders the exact target pose & material even before the first advance() tick.
        this.syncAndSolve(0.0);
        return true;
    }

    private allocateTargets(w: u32, h: u32): void {
        let canvas = this.canvas;
        if (canvas == null || w == 0 || h == 0) {
            return;
        }
        if (w == this.pixelW && h == this.pixelH && this.depthView != null) {
            return;
        }
        canvas.resize(w, h);
        this.pixelW = w;
        this.pixelH = h;

        if (this.depthView != null) { this.depthView!.release(); this.depthView = null; }
        if (this.depthTex != null) { this.depthTex!.release(); this.depthTex = null; }
        if (this.msaaView != null) { this.msaaView!.release(); this.msaaView = null; }
        if (this.msaaTex != null) { this.msaaTex!.release(); this.msaaTex = null; }

        let dDesc = new GPUTextureDesc();
        dDesc.width = w;
        dDesc.height = h;
        dDesc.format = TextureFormat.depth32float;
        dDesc.renderTarget = true;
        dDesc.sampleCount = this.sampleCount;
        let dTex = new GPUTexture(dDesc);
        this.depthTex = dTex;
        this.depthView = dTex.view();

        if (this.sampleCount > 1) {
            let mDesc = new GPUTextureDesc();
            mDesc.width = w;
            mDesc.height = h;
            mDesc.format = <TextureFormat>canvas.format;
            mDesc.renderTarget = true;
            mDesc.sampleCount = this.sampleCount;
            let mTex = new GPUTexture(mDesc);
            this.msaaTex = mTex;
            this.msaaView = mTex.view();
        }
    }

    override resize(width: f64, height: f64, scale: f64): void {
        this.width = width > 1 ? width : 1;
        this.height = height > 1 ? height : 1;
        this.scale = scale > 0.5 ? scale : 1.0;
        if (this.ready) {
            let pw = <u32>Math.min(1024, Math.max(64, Math.round(this.width * this.scale)));
            let ph = <u32>Math.min(1024, Math.max(64, Math.round(this.height * this.scale)));
            this.allocateTargets(pw, ph);
        }
    }

    override pointerMove(event: PointerEvent): void {
        let vmPx = this.vmPointerX;
        let vmPy = this.vmPointerY;
        let nx = (event.position.x / <f32>this.width) * 2.0 - 1.0;
        let ny = 1.0 - (event.position.y / <f32>this.height) * 2.0;
        if (vmPx != null) vmPx.value = <f64>nx;
        if (vmPy != null) vmPy.value = <f64>ny;
    }

    private syncAndSolve(dt: f32): void {
        // Read ViewModel inputs (with optional CLI --arg preview overrides)
        let stateName = this.argState != null
            ? this.argState!
            : (this.vmState != null ? this.vmState!.value : "idle");
        let stateIdx = stateEnumToIndex(stateName);
        if (stateIdx != this.lastStateIdx) {
            let fastCut = stateIdx == 6 || stateIdx == 8;
            this.solver!.setState(stateIdx, fastCut ? 0.34 : 0.48);
            if (stateIdx == 7 || stateIdx == 8) {
                this.pulse = 1.0;
            }
            this.lastStateIdx = stateIdx;
        }

        let targetInt = this.vmIntensity != null ? <f32>this.vmIntensity!.value : 0.65;
        let targetPx = this.vmPointerX != null ? <f32>this.vmPointerX!.value : 0.0;
        let targetPy = this.vmPointerY != null ? <f32>this.vmPointerY!.value : 0.0;
        let loopOneShot = this.vmLoopOneShot != null ? this.vmLoopOneShot!.value : false;

        let targetListen: f32 = stateIdx == 1 ? 1.0 : 0.0;
        if (dt > 0.0) {
            let damp = 1.0 - Mathf.exp(-dt * 10.0);
            this.smoothIntensity += (targetInt - this.smoothIntensity) * damp;
            this.smoothPtrX += (targetPx - this.smoothPtrX) * damp;
            this.smoothPtrY += (targetPy - this.smoothPtrY) * damp;
            this.pulse = Mathf.max(0.0, this.pulse - dt * 1.4);
            let listenDamp = 1.0 - Mathf.exp(-dt * 7.5);
            this.listeningAlpha += (targetListen - this.listeningAlpha) * listenDamp;
        } else {
            this.smoothIntensity = targetInt;
            this.smoothPtrX = targetPx;
            this.smoothPtrY = targetPy;
            this.listeningAlpha = targetListen;
        }

        if (this.argTime >= 0.0) {
            this.elapsed = this.argTime;
            this.solver!.currentClip = stateIdx;
            this.solver!.isFading = false;
            this.solver!.currentTime = this.argTime;
            if (stateIdx == 7 || stateIdx == 8) {
                this.pulse = 0.85;
            }
            this.listeningAlpha = targetListen;
            this.statePhase = this.solver!.advance(0.0, 1.0, true);
        } else {
            let speedScale: f32 = stateIdx == 5 ? (0.75 + this.smoothIntensity * 0.7) : (stateIdx == 9 ? (0.75 + this.smoothIntensity * 0.42) : 1.0);
            this.statePhase = this.solver!.advance(dt, speedScale, loopOneShot);
        }
    }

    override advance(seconds: f64): bool {
        if (!this.ready) {
            return false;
        }
        let dt = <f32>Math.min(Math.max(seconds, 0.0), 0.1);
        this.elapsed += dt;
        this.syncAndSolve(dt);
        return true;
    }

    override draw(renderer: Renderer): void {
        if (!this.ready) {
            return;
        }
        let canvas = this.canvas!;
        let solver = this.solver!;
        let asset = this.asset!;

        // Camera & transforms — plush toy gallery framing
        let aspect = <f32>this.pixelW / <f32>Math.max(1, <i32>this.pixelH);
        let compact = this.vmCompact != null && this.vmCompact!.value;
        let camDist: f32 = compact ? 3.25 : 3.58;
        let eyeX: f32 = 0.04;
        let eyeY: f32 = 0.02;
        let eyeZ: f32 = camDist;

        mat4PerspectiveZO(this.projMat, 0, 0.54, aspect, 0.1, 20.0);
        mat4LookAt(this.viewMat, 0, eyeX, eyeY, eyeZ, 0.03, -0.02, 0.0);

        // viewProj at ubo[0..15]
        mat4Multiply(this.uboData, 0, this.projMat, 0, this.viewMat, 0);

        // model matrix at ubo[16..31]: friendly slightly angled gallery view (~10 deg) + pointer parallax
        let yaw: f32 = -0.17 + this.smoothPtrX * 0.28;
        let pitch: f32 = -0.04 - this.smoothPtrY * 0.18;
        mat4FromRotationYX(this.uboData, 16, yaw, pitch);

        // cameraTime at ubo[32..35]
        this.uboData[32] = eyeX;
        this.uboData[33] = eyeY;
        this.uboData[34] = eyeZ;
        this.uboData[35] = this.elapsed;

        // params at ubo[36..39]
        let matName = this.argMaterial != null
            ? this.argMaterial!
            : (this.vmMaterial != null ? this.vmMaterial!.value : "thermal");
        this.uboData[36] = <f32>materialEnumToIndex(matName);
        this.uboData[37] = <f32>this.lastStateIdx;
        this.uboData[38] = this.smoothIntensity;
        this.uboData[39] = compact ? 1.0 : 0.0;

        // pointerPulse at ubo[40..43]
        this.uboData[40] = this.smoothPtrX;
        this.uboData[41] = this.smoothPtrY;
        this.uboData[42] = this.statePhase;
        this.uboData[43] = this.pulse;

        // primaryColor at ubo[44..47]
        let colVal: Color = this.argColor != null
            ? parseHexColor(this.argColor!)
            : (this.vmColor != null ? this.vmColor!.value : 0xFFE7E8E2);
        this.uboData[44] = <f32>Color.red(colVal) / 255.0;
        this.uboData[45] = <f32>Color.green(colVal) / 255.0;
        this.uboData[46] = <f32>Color.blue(colVal) / 255.0;
        this.uboData[47] = this.listeningAlpha;

        // skinMats at ubo[48..431]
        let skinSrc = solver.skinMats;
        for (let i = 0; i < 24 * 16; i++) {
            unchecked(this.uboData[48 + i] = skinSrc[i]);
        }

        this.uniformBuf!.update(0, this.uboData.buffer, 0, UBO_BYTES);

        // Swap fallback 1x1 texture(s) to decoded Matcaps as soon as web decode finishes
        let clayReady = !this.matcapBound && this.matcapImg != null && this.matcapImg!.width > 0;
        let metalReady = !this.metalMatcapBound && this.metalMatcapImg != null && this.metalMatcapImg!.width > 0;
        if (clayReady || metalReady) {
            let clayView: GPUTextureView? = null;
            let nextClayBound = this.matcapBound;
            if (this.matcapImg != null && this.matcapImg!.width > 0) {
                clayView = this.matcapImg!.view();
                if (clayView != null) nextClayBound = true;
            }
            if (clayView == null && this.fallbackImg != null) {
                clayView = this.fallbackImg!.view();
            }

            let metalView: GPUTextureView? = null;
            let nextMetalBound = this.metalMatcapBound;
            if (this.metalMatcapImg != null && this.metalMatcapImg!.width > 0) {
                metalView = this.metalMatcapImg!.view();
                if (metalView != null) nextMetalBound = true;
            }
            if (metalView == null && this.fallbackImg != null) {
                metalView = this.fallbackImg!.view();
            }

            if (clayView != null && metalView != null && this.pipeline != null && this.uniformBuf != null && this.matcapSampler != null) {
                let prevBg = this.bindGroup;
                this.bindGroup = new GPUBindGroup(
                    this.pipeline!.getBindGroupLayout(0),
                    [new GPUBindGroupUBO(0, this.uniformBuf!, 0, UBO_BYTES)],
                    [
                        new GPUBindGroupTexture(1, clayView),
                        new GPUBindGroupTexture(3, metalView),
                    ],
                    [new GPUBindGroupSampler(2, this.matcapSampler!)],
                );
                if (prevBg != null) {
                    prevBg.release();
                }
                this.matcapBound = nextClayBound;
                this.metalMatcapBound = nextMetalBound;
            }
        }

        // Configure color attachment for MSAA or direct
        if (this.sampleCount > 1 && this.msaaView != null) {
            this.colorAttach.view = this.msaaView;
            this.colorAttach.resolveTarget = canvas.colorView();
            this.colorAttach.storeOp = StoreOp.discard;
        } else {
            this.colorAttach.view = null;
            this.colorAttach.resolveTarget = null;
            this.colorAttach.storeOp = StoreOp.store;
        }
        this.passDesc.color = [this.colorAttach];
        this.passDesc.depthView = this.depthView;

        let pass = canvas.beginRenderPass(this.passDesc);
        pass.setViewport(0, 0, <f32>this.pixelW, <f32>this.pixelH, 0.0, 1.0);
        pass.setPipeline(this.pipeline!);
        pass.setBindGroup(0, this.bindGroup!);
        pass.setVertexBuffer(0, this.vertexBuf!, 0);
        pass.setIndexBuffer(this.indexBuf!, <u32>IndexFormat.uint16, 0);
        pass.drawIndexed(asset.indexCount);
        if (this.listeningAlpha > 0.004 && this.ringPipeline != null && this.ringBindGroup != null) {
            pass.setPipeline(this.ringPipeline!);
            pass.setBindGroup(0, this.ringBindGroup!);
            pass.draw(18);
        }
        pass.finish();

        // Composite GPUCanvas into Rive layout box
        let sx = <f32>(this.width / <f64>this.pixelW);
        let sy = <f32>(this.height / <f64>this.pixelH);
        renderer.save();
        renderer.transform(Mat2D.withScale(sx, sy));
        renderer.drawImage(canvas.image, this.sampler, BlendMode.srcOver, 1.0);
        renderer.restore();
    }
}
