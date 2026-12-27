// SQ-Palma Unified 3D Hand Shader (GPU 4-Bone Linear Blend Skinning + 15 Material Presets)
// 0=thermal, 1=frosted, 2=metal, 3=plasticine, 4=candy, 5=glitter,
// 6=membrane, 7=quicksand, 8=cathode, 9=titanium, 10=clay, 11=aurora, 12=sunset, 13=squish, 14=toon
// Zero `discard` statements for full 4x MSAA compatibility on WebGPU / Metal / WebGL2.

struct FrameUniforms {
    viewProj: mat4x4<f32>,
    model: mat4x4<f32>,
    // xyz = camera world position, w = elapsed time (seconds)
    cameraTime: vec4<f32>,
    // x = materialIndex (0..14), y = stateIndex (0..9), z = intensity (0..1), w = compactMode (0/1)
    params: vec4<f32>,
    // x = pointerX (-1..1), y = pointerY (-1..1), z = statePhase (0..1), w = pulse (0..1)
    pointerPulse: vec4<f32>,
    // Custom tint / primary color (rgba 0..1)
    primaryColor: vec4<f32>,
    // Up to 24 bone skinning matrices
    skinMats: array<mat4x4<f32>, 24>,
};

@group(0) @binding(0) var<uniform> u: FrameUniforms;
@group(0) @binding(1) var matcapTex: texture_2d<f32>;
@group(0) @binding(2) var matcapSampler: sampler;
@group(0) @binding(3) var metalTex: texture_2d<f32>;

struct VertexIn {
    @location(0) position: vec3<f32>,
    @location(1) normal: vec3<f32>,
    @location(2) joints: vec4<u32>,
    @location(3) weights: vec4<f32>,
    // x = wristFade (0 bottom -> 1 hand), y = tipHeat, z = raytracedAO, w = fingerId/5
    @location(4) mask: vec4<f32>,
};

struct VertexOut {
    @builtin(position) clipPos: vec4<f32>,
    @location(0) worldPos: vec3<f32>,
    @location(1) worldNormal: vec3<f32>,
    @location(2) mask: vec4<f32>,
    @location(3) localPos: vec3<f32>,
};

@vertex
fn vs_main(in: VertexIn) -> VertexOut {
    let w = in.weights;
    let wSum = max(w.x + w.y + w.z + w.w, 0.0001);
    let nw = w / wSum;

    let m0 = u.skinMats[min(in.joints.x, 23u)];
    let m1 = u.skinMats[min(in.joints.y, 23u)];
    let m2 = u.skinMats[min(in.joints.z, 23u)];
    let m3 = u.skinMats[min(in.joints.w, 23u)];

    let skinMat = m0 * nw.x + m1 * nw.y + m2 * nw.z + m3 * nw.w;

    let skinnedPos = skinMat * vec4<f32>(in.position, 1.0);
    let skinnedNorm = (skinMat * vec4<f32>(in.normal, 0.0)).xyz;

    let worldPos4 = u.model * skinnedPos;
    let worldNormal = normalize((u.model * vec4<f32>(skinnedNorm, 0.0)).xyz);

    var out: VertexOut;
    out.clipPos = u.viewProj * worldPos4;
    out.worldPos = worldPos4.xyz;
    out.worldNormal = worldNormal;
    out.mask = in.mask;
    out.localPos = skinnedPos.xyz;
    return out;
}

// Rich 7-band infrared false-color thermal ramp inspired by @me____likex
fn thermalPalette(tRaw: f32) -> vec3<f32> {
    let t = clamp(tRaw, 0.0, 1.0);
    let c0 = vec3<f32>(0.035, 0.045, 0.22); // deep midnight indigo
    let c1 = vec3<f32>(0.12,  0.24,  0.76); // rich cobalt blue
    let c2 = vec3<f32>(0.18,  0.78,  0.94); // icy electric cyan
    let c3 = vec3<f32>(0.54,  0.94,  0.46); // mint / lime green
    let c4 = vec3<f32>(0.98,  0.86,  0.30); // warm butter gold
    let c5 = vec3<f32>(0.96,  0.42,  0.36); // coral orange-red
    let c6 = vec3<f32>(0.88,  0.32,  0.74); // luminous magenta-lavender

    let s = t * 6.0;
    if (s < 1.0) { return mix(c0, c1, s); }
    if (s < 2.0) { return mix(c1, c2, s - 1.0); }
    if (s < 3.0) { return mix(c2, c3, s - 2.0); }
    if (s < 4.0) { return mix(c3, c4, s - 3.0); }
    if (s < 5.0) { return mix(c4, c5, s - 4.0); }
    return mix(c5, c6, s - 5.0);
}

// -----------------------------------------------------------------------------
// Material 0: THERMAL (Signature SQ-Palma Infrared Gradient + Fresnel Rim)
// -----------------------------------------------------------------------------
fn shadeThermal(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let time = u.cameraTime.w;
    let state = i32(round(u.params.y));
    let intensity = u.params.z;
    let compact = u.params.w;
    let cursor = u.pointerPulse.xy;
    let pulse = u.pointerPulse.w;

    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let tipHeat = in.mask.y;
    let ao = in.mask.z;
    let fingerNorm = in.mask.w;

    // Domain-warped organic 3D thermal field (zero artifacts, silky gradients)
    let p = in.worldPos;
    let palmCoord = (in.localPos.xy - vec2<f32>(0.0, -0.06)) / vec2<f32>(0.34, 0.28);
    let palmHeat = exp(-dot(palmCoord, palmCoord) * 1.3);
    let wx = p.x + 0.22 * sin(p.y * 2.6 + time * 0.75);
    let wy = p.y + 0.20 * cos(p.x * 2.4 - time * 0.65);
    let flow = 0.50
        + 0.24 * sin(wy * 2.5 - time * (0.9 + intensity * 1.1) + wx * 1.6)
        + 0.16 * cos(wx * 3.1 + p.z * 2.6 + time * 0.7)
        + 0.10 * sin((wx - wy) * 3.8 + time * 1.25);

    // Subtle directional sculptural lighting contrast (deep indigo shadows on side/hollows)
    let softDir = dot(N, normalize(vec3<f32>(0.22, 0.48, 0.85))) * 0.5 + 0.5;
    let sculpt = mix(0.02, 0.42, pow(softDir, 1.85));

    // Only activate pointer concentric ripple when cursor moves off origin
    let cursorActive = smoothstep(0.02, 0.18, length(cursor));
    let pDist = length(p.xy - vec2<f32>(cursor.x * 0.65, cursor.y * 0.65));
    let ripple = sin(pDist * 13.0 - time * 5.0) * exp(-pDist * 2.5) * 0.18 * cursorActive;

    // State-choreographed heat distribution (full dramatic 0.04..0.95 infrared dynamic range)
    var heat = flow * 0.36 + sculpt * 0.55 + ripple;
    if (state == 0) {
        // idle: deep midnight indigo -> cobalt lower palm -> glowing ice cyan center + amber fingertip kisses
        let gradY = smoothstep(-0.85, 0.78, p.y);
        heat = 0.04 + sculpt * 0.34 + flow * 0.18 + palmHeat * 0.18 + tipHeat * (0.34 + 0.12 * gradY) + ripple;
    } else if (state == 1) {
        // listening: calm warm reception glow inside the cupped palm (standalone rings float outside)
        let calmBreath = 0.5 + 0.5 * sin(time * 2.6);
        heat = 0.06 + sculpt * 0.28 + flow * 0.16
            + palmHeat * (0.28 + 0.16 * intensity * (0.65 + 0.35 * calmBreath))
            + tipHeat * 0.20 + ripple;
    } else if (state == 2) {
        // thinking: deep indigo palm with warm butter-gold/coral hotspots cycling across fingertips
        let fingerPulse = 0.5 + 0.5 * sin(time * 4.8 - fingerNorm * 6.283);
        heat = 0.04 + sculpt * 0.28 + flow * 0.16 + tipHeat * (0.42 + 0.32 * fingerPulse * intensity) + palmHeat * 0.16 + ripple;
    } else if (state == 3) {
        // searching: luminous magenta-pink scanning ring sweeping smoothly from wrist to fingertips
        let sweepY = fract(time * 0.72) * 2.2 - 1.05;
        let band = exp(-pow((p.y - sweepY) * 4.6, 2.0));
        heat = 0.06 + sculpt * 0.30 + flow * 0.16 + band * 0.74 + ripple;
    } else if (state == 4) {
        // tool: deep cobalt hand with smooth, zigzag-free glowing amber-coral thermal tips on thumb/index/middle
        let radialFocus = smoothstep(-0.14, 0.16, p.x);
        let activeTip = tipHeat * mix(1.0 - smoothstep(0.58, 0.82, fingerNorm), radialFocus, 0.55);
        heat = 0.05 + sculpt * 0.26 + activeTip * (0.66 + 0.18 * sin(time * 5.0)) + ripple;
    } else if (state == 5) {
        // streaming: vibrant aurora flow of cobalt -> cyan -> lime -> warm amber surging upward
        let surge = 0.5 + 0.5 * sin(p.y * 4.4 - time * (3.2 + intensity * 2.4) + p.x * 1.5);
        heat = 0.10 + sculpt * 0.26 + surge * 0.48 + tipHeat * 0.22 + ripple;
    } else if (state == 6) {
        // approval: serene cobalt/cyan forearm + warm butter-gold palm & finger pads
        heat = 0.06 + sculpt * 0.24 + (palmHeat * 0.38 + tipHeat * 0.40) * (0.94 + 0.06 * sin(time * 1.1)) + ripple;
    } else if (state == 7) {
        // done: thermal heat builds at thumb/middle pinch (0..0.35), then explodes in a
        // crisp cyan-lime-gold radial shockwave right at the exact finger-snap beat (0.36..0.72)!
        let phase = u.pointerPulse.z;
        let snapT = clamp((phase - 0.35) / 0.38, 0.0, 1.0);
        let snapEnv = smoothstep(0.34, 0.40, phase) * (1.0 - smoothstep(0.55, 0.92, phase));
        let ringDist = length(p.xy - vec2<f32>(0.18, 0.16));
        let shockRing = exp(-pow((ringDist - snapT * 1.15) * 4.5, 2.0)) * snapEnv;
        let prePinch = tipHeat * smoothstep(0.05, 0.34, phase) * (1.0 - smoothstep(0.35, 0.46, phase));
        heat = clamp(0.10 + sculpt * 0.24 + prePinch * 0.44 + shockRing * 0.52 + palmHeat * 0.18 + ripple, 0.0, 0.74);
    } else if (state == 8) {
        // error: dramatic deep indigo shadows with coral-red/magenta warning pulse
        let errPulse = 0.5 + 0.5 * sin(time * 4.5);
        heat = 0.16 + sculpt * 0.22 + (0.44 + 0.28 * errPulse) * (0.40 + 0.60 * (tipHeat + palmHeat)) + ripple;
    } else if (state == 9) {
        // queued: wave-by-wave rhythmic fingertip cascade (0.22..0.58) with calm rest
        let phase = u.pointerPulse.z;
        let targetPhase = 0.22 + (1.0 - fingerNorm) * 0.38;
        let beatDist = phase - targetPhase;
        let fingerWave = exp(-pow(beatDist / 0.095, 2.0));
        heat = 0.08 + sculpt * 0.28 + flow * 0.14 + tipHeat * (0.20 + 0.56 * fingerWave * (0.65 + 0.35 * intensity)) + ripple;
    }

    var col = thermalPalette(heat);

    // Velvety matte-satin sculptural core depth + subtle raytraced crevice AO
    let velvet = mix(0.42, 1.08, pow(ndotv, 0.72)) * mix(0.84, 1.0, ao);
    col *= velvet;

    // Signature crisp glowing Fresnel rim outline (electric lime-mint on cool areas -> coral-pink on hot)
    let rimPower = mix(3.1, 2.1, compact);
    let fresnel = pow(1.0 - ndotv, rimPower);
    let rimCool = vec3<f32>(0.38, 1.00, 0.54); // electric lime-mint
    let rimHot  = vec3<f32>(1.00, 0.36, 0.58); // luminous coral-pink
    let rimColor = mix(rimCool, rimHot, smoothstep(0.46, 0.84, heat));
    let rimStrength = mix(1.15, 1.50, compact);
    col = mix(col, rimColor, clamp(fresnel * rimStrength, 0.0, 0.95));

    let alpha = wristFade;
    return vec4<f32>(col * alpha, alpha);
}

// -----------------------------------------------------------------------------
// Material 1: CLAY (Rich Sculpted Designer-Clay Matcap + Soft Warm AO)
// -----------------------------------------------------------------------------
fn shadeClay(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let camFwd = normalize(u.cameraTime.xyz);
    let camRight = normalize(cross(vec3<f32>(0.0, 1.0, 0.0), camFwd));
    let camUp = cross(camFwd, camRight);
    let vn = vec2<f32>(dot(N, camRight), dot(N, camUp));
    let matcapUV = clamp(
        vec2<f32>(vn.x * 0.46 + 0.5, 0.5 - vn.y * 0.46),
        vec2<f32>(0.03),
        vec2<f32>(0.97)
    );
    let mc = textureSampleLevel(matcapTex, matcapSampler, matcapUV, 0.0).rgb;
    let tintRatio = u.primaryColor.rgb / vec3<f32>(0.94, 0.85, 0.82);
    var col = mc * mix(vec3<f32>(1.0), tintRatio, 0.80);

    // Soft natural warm-clay AO in creases (zero harsh red stripes inside finger gaps!)
    let ao = smoothstep(0.08, 0.92, in.mask.z);
    let clayCrease = mix(vec3<f32>(0.76, 0.64, 0.62), vec3<f32>(1.0), ao);
    col *= clayCrease;

    // Delicate velvety peach-cream micro-rim for crisp rounded vinyl contours
    let velvetRim = pow(1.0 - ndotv, 3.2) * 0.10;
    col += vec3<f32>(1.0, 0.96, 0.94) * velvetRim * ao;

    let state = i32(round(u.params.y));
    if (state == 8) {
        col = mix(col, vec3<f32>(0.96, 0.44, 0.48), 0.18 * (0.5 + 0.5 * sin(u.cameraTime.w * 4.5)));
    }
    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 1: FROSTED (Frosted Translucent Silicone / Jelly Gradient — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeFrosted(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let tip = in.mask.y;
    let time = u.cameraTime.w;
    let intensity = u.params.z;

    // User-customizable jelly pigment + pure creamy frosted white base
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.02), vec3<f32>(1.0));
    let milkBase = mix(vec3<f32>(0.995, 0.992, 0.990), pigment, 0.04);

    // Smooth vertical/slight-diagonal gradient: pure creamy white at wrist/lower palm -> vivid pigment on upper hand & fingers
    let gradRaw = smoothstep(-0.46, 0.14, in.localPos.y + in.localPos.x * 0.14);
    let gradT = clamp(mix(gradRaw, 1.0, tip * 0.32), 0.0, 1.0);
    let baseAlbedo = mix(milkBase, pigment, gradT);

    // Beer-Lambert optical thickness applies mainly to the colored dye; white milk scatters cleanly without darkening
    let coreExp = mix(1.04, 1.45, gradT);
    let thickCore = pow(max(baseAlbedo, vec3<f32>(0.015)), vec3<f32>(coreExp));
    var body = mix(baseAlbedo * mix(1.0, 0.96, gradT), thickCore * mix(1.0, 0.92, gradT), pow(ndotv, 1.1));

    // Colored subsurface crevice absorption on colored region; ultra-clean soft shading on white base
    let deepCrevice = pow(max(baseAlbedo, vec3<f32>(0.015)), vec3<f32>(mix(1.12, 1.78, gradT))) * mix(0.88, 0.62, gradT);
    body = mix(deepCrevice, body, mix(mix(0.65, 0.24, gradT), 1.0, ao));

    // Soft studio softbox lighting: high internal multi-bounce scatter on white base (never muddy gray),
    // rich sculptural diffuse on saturated colored top
    let keyDir = normalize(vec3<f32>(-0.46, 0.72, 0.52));
    let backDir = normalize(vec3<f32>(0.62, 0.42, -0.66));
    let bounceDir = normalize(vec3<f32>(0.15, -0.86, 0.48));

    let wrapKey = clamp((dot(N, keyDir) + 0.84) / 1.84, 0.0, 1.0);
    let wrapBounce = clamp((dot(N, bounceDir) + 0.65) / 1.65, 0.0, 1.0);
    let hemi = N.y * 0.5 + 0.5;

    let baseAmbient = mix(0.82, 0.36, gradT);
    let keyGain = mix(0.18, 0.46, gradT);
    let bounceGain = mix(0.06, 0.14, gradT);

    // Warm/vivid internal subsurface transmission (primarily in colored region & backlit edges)
    let backDot = clamp(dot(V, normalize(-backDir + N * 0.50)), 0.0, 1.0);
    let sssMask = pow(backDot, 2.2) * (0.28 + 0.55 * (1.0 - ndotv));
    let breath = 0.96 + 0.08 * intensity * (0.5 + 0.5 * sin(time * 2.4 - in.worldPos.y * 2.0));
    let sssCol = mix(baseAlbedo, vec3<f32>(1.0, 0.99, 0.98), 0.24)
        * (sssMask * mix(0.08, 0.34, gradT) + tip * (1.0 - ndotv) * 0.16) * breath;

    var col = body * (baseAmbient + wrapKey * keyGain + wrapBounce * bounceGain + hemi * 0.04) + sssCol;

    // Directional frosted outer shell: bright milky-white frost on lit bevels, soft pearl-gray on shaded bevels
    let fresnelSoft = pow(1.0 - ndotv, 1.85);
    let fresnelEdge = pow(1.0 - ndotv, 3.8);
    let litEdge = clamp(dot(N, keyDir) * 0.5 + 0.55, 0.0, 1.0);
    let frostLit = mix(baseAlbedo, vec3<f32>(0.995, 0.993, 0.990), mix(0.85, 0.60, gradT));
    let frostShadow = mix(baseAlbedo * mix(0.92, 0.78, gradT), vec3<f32>(0.88, 0.88, 0.89), 0.48);
    let frostTint = mix(frostShadow, frostLit, litEdge);
    col = mix(col, frostTint, clamp(fresnelSoft * 0.50 + fresnelEdge * 0.26, 0.0, 0.74));

    // Broad, velvety frosted softbox sheen (zero sharp plastic pinpoint, kept subtle on white base)
    let Hkey = normalize(keyDir + V);
    let specBroad = pow(max(dot(N, Hkey), 0.0), 9.0) * mix(0.06, 0.18, gradT);
    let Hfill = normalize(normalize(vec3<f32>(0.55, 0.30, 0.78)) + V);
    let specFill = pow(max(dot(N, Hfill), 0.0), 10.0) * mix(0.03, 0.08, gradT);
    col += vec3<f32>(1.0, 0.998, 0.995) * specBroad * mix(0.35, 1.0, ao);
    col += mix(baseAlbedo, vec3<f32>(0.98), 0.52) * specFill * ao;

    // Gentle soft-shoulder compression starting high (0.90) so white stays crisp luminous white
    let over = max(col - vec3<f32>(0.90), vec3<f32>(0.0));
    col = col - over * (over / (over + vec3<f32>(0.55)));

    let alpha = clamp(mix(0.93, 0.995, fresnelSoft), 0.0, 1.0) * wristFade;
    return vec4<f32>(col * alpha, alpha);
}

fn metalHash3(p: vec3<f32>) -> f32 {
    let q = fract(p * 0.1031);
    let d = dot(q, q.yzx + vec3<f32>(33.33));
    return fract((q.x + q.y) * q.z + d);
}

fn metalNoise3(p: vec3<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    let n000 = metalHash3(i + vec3<f32>(0.0, 0.0, 0.0));
    let n100 = metalHash3(i + vec3<f32>(1.0, 0.0, 0.0));
    let n010 = metalHash3(i + vec3<f32>(0.0, 1.0, 0.0));
    let n110 = metalHash3(i + vec3<f32>(1.0, 1.0, 0.0));
    let n001 = metalHash3(i + vec3<f32>(0.0, 0.0, 1.0));
    let n101 = metalHash3(i + vec3<f32>(1.0, 0.0, 1.0));
    let n011 = metalHash3(i + vec3<f32>(0.0, 1.0, 1.0));
    let n111 = metalHash3(i + vec3<f32>(1.0, 1.0, 1.0));
    let nx00 = mix(n000, n100, u.x);
    let nx10 = mix(n010, n110, u.x);
    let nx01 = mix(n001, n101, u.x);
    let nx11 = mix(n011, n111, u.x);
    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

// -----------------------------------------------------------------------------
// Material 7: METAL (Weathered Brushed Silver-Chrome — Fixed Original Finish)
// -----------------------------------------------------------------------------
fn shadeMetal(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);

    // Subtle object-space brushed/scratched micro-normal perturbation (locked to 3D hand)
    let p = in.localPos;
    let g1 = metalNoise3(vec3<f32>(p.x * 26.0, p.y * 8.0, p.z * 26.0)) - 0.5;
    let g2 = metalNoise3(vec3<f32>(p.x * 58.0, p.y * 58.0, p.z * 18.0)) - 0.5;
    let g3 = metalNoise3(vec3<f32>(p.x * 16.0 + 4.3, p.y * 42.0, p.z * 42.0)) - 0.5;
    let bump = vec3<f32>(g1 * 0.65 + g2 * 0.35, g3 * 0.65 + g2 * 0.35, g1 * 0.45 - g3 * 0.45);
    let Nb = normalize(N + bump * 0.048);

    // View-space spherical Matcap sampling from weathered silver-chrome sphere (ignores primaryColor)
    let camFwd = normalize(u.cameraTime.xyz);
    let camRight = normalize(cross(vec3<f32>(0.0, 1.0, 0.0), camFwd));
    let camUp = cross(camFwd, camRight);
    let vn = vec2<f32>(dot(Nb, camRight), dot(Nb, camUp));
    let matcapUV = clamp(
        vec2<f32>(vn.x * 0.472 + 0.5, 0.5 - vn.y * 0.472),
        vec2<f32>(0.025),
        vec2<f32>(0.975)
    );
    var col = textureSampleLevel(metalTex, matcapSampler, matcapUV, 0.0).rgb;

    // Subtle micro-wear contrast variation + tarnished gunmetal patina inside finger crevices
    let microWear = 0.95 + (g1 * 0.5 + g2 * 0.5) * 0.14;
    col *= microWear * mix(vec3<f32>(0.30, 0.31, 0.33), vec3<f32>(1.0), ao);

    // Crisp cool-silver metallic edge catch so dark reflection bands stay readable on black canvas
    let edgeSheen = pow(1.0 - ndotv, 4.0) * 0.16 * ao;
    col += vec3<f32>(0.88, 0.91, 0.95) * edgeSheen;

    return vec4<f32>(col * wristFade, wristFade);
}

// Helper: Rodrigues RGB hue rotation around (1,1,1)/sqrt(3) for analogous color shifts
fn hueShift(col: vec3<f32>, angle: f32) -> vec3<f32> {
    let k = vec3<f32>(0.57735027);
    let c = cos(angle);
    let s = sin(angle);
    return clamp(
        col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c),
        vec3<f32>(0.0),
        vec3<f32>(1.0)
    );
}

fn clayHash3(p: vec3<f32>) -> f32 {
    return fract(sin(dot(p, vec3<f32>(127.1, 311.7, 74.7))) * 43758.5453);
}

fn clayNoise3(p: vec3<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    let n000 = clayHash3(i + vec3<f32>(0.0, 0.0, 0.0));
    let n100 = clayHash3(i + vec3<f32>(1.0, 0.0, 0.0));
    let n010 = clayHash3(i + vec3<f32>(0.0, 1.0, 0.0));
    let n110 = clayHash3(i + vec3<f32>(1.0, 1.0, 0.0));
    let n001 = clayHash3(i + vec3<f32>(0.0, 0.0, 1.0));
    let n101 = clayHash3(i + vec3<f32>(1.0, 0.0, 1.0));
    let n011 = clayHash3(i + vec3<f32>(0.0, 1.0, 1.0));
    let n111 = clayHash3(i + vec3<f32>(1.0, 1.0, 1.0));
    let nx00 = mix(n000, n100, u.x);
    let nx10 = mix(n010, n110, u.x);
    let nx01 = mix(n001, n101, u.x);
    let nx11 = mix(n011, n111, u.x);
    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

fn clayRot(p: vec3<f32>) -> vec3<f32> {
    // Orthonormal 3D rotation to break all axis alignment between noise octaves
    return vec3<f32>(
        0.00 * p.x + 0.80 * p.y + 0.60 * p.z,
       -0.80 * p.x + 0.36 * p.y - 0.48 * p.z,
       -0.60 * p.x - 0.48 * p.y + 0.64 * p.z
    );
}

fn clayHeight(p: vec3<f32>) -> f32 {
    // Gentle, organic broad thumb-pressed clay undulations (zero grid/sponge dots)
    let p1 = p * 5.6;
    let d1 = clayNoise3(p1);
    let p2 = clayRot(p * 11.5) + vec3<f32>(d1 * 0.45, -d1 * 0.35, d1 * 0.30);
    let d2 = clayNoise3(p2);
    let p3 = clayRot(clayRot(p * 24.0)) + vec3<f32>(2.7, -1.9, 4.1);
    let d3 = clayNoise3(p3);
    return d1 * 0.62 + d2 * 0.28 + d3 * 0.10;
}

// -----------------------------------------------------------------------------
// Material 8: PLASTICINE (Stop-Motion Hand-Sculpted Clay — Customizable Color)
// -----------------------------------------------------------------------------
fn shadePlasticine(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.05, 0.94, in.mask.z);
    let p = in.localPos;

    // Soft organic thumb-pressed clay dents (smooth broad undulations, zero sponge pitting)
    let eps: f32 = 0.020;
    let h0 = clayHeight(p);
    let gx = clayHeight(p + vec3<f32>(eps, 0.0, 0.0)) - h0;
    let gy = clayHeight(p + vec3<f32>(0.0, eps, 0.0)) - h0;
    let gz = clayHeight(p + vec3<f32>(0.0, 0.0, eps)) - h0;
    let finePore = clayNoise3(clayRot(p * 54.0) + vec3<f32>(7.3, 2.1, 5.9)) - 0.5;
    let bump = vec3<f32>(gx, gy, gz) * 1.65 + vec3<f32>(finePore, -finePore, finePore * 0.6) * 0.016;
    let Nb = normalize(N - bump);

    // Rich LocoRoco stop-motion clay pigment with whisper-subtle natural mineral speckling
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.04), vec3<f32>(1.0));
    let speck = 0.97 + (h0 - 0.5) * 0.06 + finePore * 0.045;
    let clayCol = pigment * speck;

    // Warm miniature-daylight studio lighting with rich saturated shadows (never gray/chalky)
    let shadowCol = pow(max(clayCol, vec3<f32>(0.02)), vec3<f32>(1.48)) * 0.48;
    let keyDir = normalize(vec3<f32>(-0.56, 0.72, 0.42));
    let skyDir = normalize(vec3<f32>(0.58, 0.56, 0.36));
    let bounceDir = normalize(vec3<f32>(0.05, -0.92, 0.38));

    let wrapKey = clamp((dot(Nb, keyDir) + 0.52) / 1.52, 0.0, 1.0);
    let wrapSky = clamp((dot(Nb, skyDir) + 0.35) / 1.35, 0.0, 1.0);
    let wrapBounce = clamp((dot(Nb, bounceDir) + 0.45) / 1.45, 0.0, 1.0);

    var col = mix(shadowCol, clayCol * 0.99, smoothstep(0.04, 0.94, wrapKey));
    col += mix(clayCol, vec3<f32>(0.84, 0.92, 1.0), 0.28) * wrapSky * 0.11;
    col += mix(clayCol, vec3<f32>(1.0, 0.88, 0.64), 0.26) * wrapBounce * 0.13;

    // Soft warm pinched-clay crevice occlusion inside finger gaps
    let deepFold = pow(max(clayCol, vec3<f32>(0.02)), vec3<f32>(1.56)) * 0.42;
    col = mix(deepFold, col, mix(0.26, 1.0, ao));

    // Gentle waxy oil-clay sheen subtly broken by hand-sculpted dents (zero chalky glare)
    let Hkey = normalize(keyDir + V);
    let waxBroad = pow(max(dot(Nb, Hkey), 0.0), 14.0) * 0.13;
    let waxTight = pow(max(dot(Nb, Hkey), 0.0), 34.0) * 0.08;
    col += mix(clayCol, vec3<f32>(1.0, 0.985, 0.95), 0.64) * (waxBroad + waxTight) * mix(0.30, 1.0, ao);

    // Subtle soft daylight rim so round clay fingers read cleanly
    let rim = pow(1.0 - clamp(dot(Nb, V), 0.0, 1.0), 3.0) * 0.11;
    col += mix(clayCol, vec3<f32>(1.0, 0.98, 0.94), 0.50) * rim * ao;

    // Gentle shoulder compression
    let over = max(col - vec3<f32>(0.88), vec3<f32>(0.0));
    col = col - over * (over / (over + vec3<f32>(0.48)));

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 9: CANDY (Luminous Neon Airbrush Pop-Art Toy — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeCandy(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;
    let intensity = u.params.z;

    // Ultra-vivid pop-art core + crisp analogous hue-shifted bloom & deep jewel shadow
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.03), vec3<f32>(1.0));
    let hiHue = mix(hueShift(pigment, 0.44), vec3<f32>(1.0, 0.99, 0.98), 0.08);
    let loHue = pow(max(hueShift(pigment, -0.48), vec3<f32>(0.02)), vec3<f32>(1.60)) * 0.56;

    let keyDir = normalize(vec3<f32>(-0.54, 0.70, 0.47));
    let bounceDir = normalize(vec3<f32>(0.48, -0.76, 0.44));

    let lit = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);
    let gradY = smoothstep(-0.58, 0.52, in.localPos.y - in.localPos.x * 0.25);
    let airMix = clamp(lit * 0.62 + gradY * 0.38, 0.0, 1.0);

    // Saturated 3-stop neon airbrush ramp (keeps palm center punchy & colorful, never washed white)
    var col = mix(loHue, pigment * 0.98, smoothstep(0.04, 0.54, airMix));
    col = mix(col, hiHue * 1.02, smoothstep(0.52, 0.98, airMix) * 0.56);

    // Rich jewel-tone crevices
    col = mix(loHue * 0.66, col, mix(0.32, 1.0, ao));

    // Pop-art secondary colored bounce light from lower-right
    let bounce = pow(max(dot(N, bounceDir), 0.0), 1.9) * 0.20;
    col += hiHue * bounce;

    // Crisp incandescent luminous Fresnel edge highlight around contour
    let rimBroad = pow(1.0 - ndotv, 1.85);
    let rimCrisp = pow(1.0 - ndotv, 4.0);
    let breath = 0.94 + 0.12 * intensity * (0.5 + 0.5 * sin(time * 2.6 - in.worldPos.y * 2.2));
    let rimPastel = mix(hiHue, vec3<f32>(1.0, 0.99, 1.0), 0.56) * breath;
    col = mix(col, rimPastel, clamp(rimBroad * 0.54, 0.0, 0.68));
    col += mix(hiHue, vec3<f32>(1.0, 0.995, 1.0), 0.86) * rimCrisp * 0.95 * mix(0.45, 1.0, ao);

    // Clean localized glossy-inflatable airbrush catchlight (zero wide palm blowout)
    let Hkey = normalize(keyDir + V);
    let specAir = pow(max(dot(N, Hkey), 0.0), 16.0) * 0.16;
    let specPop = pow(max(dot(N, Hkey), 0.0), 46.0) * 0.18;
    col += mix(hiHue, vec3<f32>(1.0), 0.68) * (specAir + specPop) * mix(0.42, 1.0, ao);

    // Smooth shoulder compression
    let over = max(col - vec3<f32>(0.86), vec3<f32>(0.0));
    col = col - over * (over / (over + vec3<f32>(0.48)));

    return vec4<f32>(col * wristFade, wristFade);
}

fn glitterHash3v(p: vec3<f32>) -> vec3<f32> {
    let q = vec3<f32>(
        dot(p, vec3<f32>(127.1, 311.7, 74.7)),
        dot(p, vec3<f32>(269.5, 183.3, 246.1)),
        dot(p, vec3<f32>(113.5, 271.9, 124.6))
    );
    return fract(sin(q) * 43758.5453);
}

// -----------------------------------------------------------------------------
// Material 5: GLITTER (Sugar Sparkle Soft Candy — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeGlitter(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.03), vec3<f32>(1.0));

    let colA = hueShift(pigment, 0.30);
    let colB = hueShift(pigment, -0.22);
    let gradT = smoothstep(-0.55, 0.55, in.localPos.y + in.localPos.x * 0.35);
    let base = mix(colB, colA, gradT);

    let keyDir = normalize(vec3<f32>(-0.45, 0.68, 0.58));
    let wrapKey = clamp((dot(N, keyDir) + 0.65) / 1.65, 0.0, 1.0);
    var col = base * (0.64 + 0.36 * wrapKey);

    let pastelFold = pow(max(base, vec3<f32>(0.02)), vec3<f32>(1.35)) * 0.72;
    col = mix(pastelFold, col, mix(0.42, 1.0, ao));

    // Dreamy frosted-sugar pastel Fresnel halo
    let fresSoft = pow(1.0 - ndotv, 1.75);
    let fresEdge = pow(1.0 - ndotv, 3.6);
    let haloCol = mix(base, vec3<f32>(1.0), 0.76);
    col = mix(col, haloCol, clamp(fresSoft * 0.48 + fresEdge * 0.44, 0.0, 0.80));

    // 2-layer 3D Voronoi crisp sugar-glitter specks locked to mesh
    let p1 = in.localPos * 36.0;
    let i1 = floor(p1);
    let f1 = fract(p1);
    let h1 = glitterHash3v(i1);
    let d1 = length(f1 - (vec3<f32>(0.18) + 0.64 * h1));
    let active1 = step(0.68, h1.z);
    let dot1 = (1.0 - smoothstep(0.05, 0.15, d1)) * active1;
    let twinkle = 0.55 + 0.45 * sin(time * 3.8 + h1.x * 50.0 + ndotv * 5.0);

    let p2 = clayRot(in.localPos) * 70.0;
    let i2 = floor(p2);
    let f2 = fract(p2);
    let h2 = glitterHash3v(i2);
    let d2 = length(f2 - (vec3<f32>(0.18) + 0.64 * h2));
    let active2 = step(0.60, h2.z);
    let dot2 = (1.0 - smoothstep(0.06, 0.20, d2)) * active2 * 0.60;

    col += mix(base, vec3<f32>(1.0), 0.90) * clamp(dot1 * twinkle + dot2, 0.0, 1.15) * 0.85;

    let Hkey = normalize(keyDir + V);
    col += vec3<f32>(1.0) * pow(max(dot(N, Hkey), 0.0), 28.0) * 0.24 * ao;

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 6: MEMBRANE (Frosted Translucent Membrane — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeMembrane(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.02), vec3<f32>(1.0));
    let keyDir = normalize(vec3<f32>(-0.42, 0.72, 0.55));

    let deepCore = pow(max(pigment, vec3<f32>(0.02)), vec3<f32>(1.30)) * 0.72;
    let glowTop = mix(pigment, vec3<f32>(0.90, 0.98, 1.0), 0.42);
    let bloomT = smoothstep(-0.45, 0.45, in.localPos.y * 0.6 + dot(N, keyDir) * 0.5);
    var col = mix(deepCore, glowTop, bloomT);

    col = mix(deepCore * 0.76, col, mix(0.45, 1.0, ao));

    // Wide velvety glowing translucent Fresnel membrane shell
    let fresSoft = pow(1.0 - ndotv, 1.55);
    let fresEdge = pow(1.0 - ndotv, 3.4);
    let shellCol = mix(pigment, vec3<f32>(0.92, 0.99, 1.0), 0.58);
    col = mix(col, shellCol, clamp(fresSoft * 0.58 + fresEdge * 0.32, 0.0, 0.84));
    col += mix(pigment, vec3<f32>(0.95, 1.0, 1.0), 0.45) * 0.18 * (1.0 - ndotv);

    let Hkey = normalize(keyDir + V);
    col += vec3<f32>(0.96, 0.99, 1.0) * pow(max(dot(N, Hkey), 0.0), 14.0) * 0.18 * ao;

    let alpha = clamp(mix(0.86, 0.99, fresSoft), 0.0, 1.0) * wristFade;
    return vec4<f32>(col * alpha, alpha);
}

// -----------------------------------------------------------------------------
// Material 7: QUICKSAND (Obsidian-Indigo-Gold Flowing Eclipse — Fixed Original)
// -----------------------------------------------------------------------------
fn shadeQuicksand(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;

    let e = 1.0 - ndotv;
    let sand = (clayNoise3(in.localPos * 26.0 - vec3<f32>(0.0, time * 0.55, 0.0)) - 0.5) * 0.10;
    let uEdge = clamp(e + sand * smoothstep(0.25, 0.85, e), 0.0, 1.0);

    let darkCore = vec3<f32>(0.032, 0.032, 0.105) * mix(0.65, 1.10, ao);
    let royalViolet = vec3<f32>(0.36, 0.26, 0.86);
    let goldenAmber = vec3<f32>(1.0, 0.76, 0.22);
    let honeyCream = vec3<f32>(1.0, 0.95, 0.70);

    var col = mix(darkCore, royalViolet, smoothstep(0.18, 0.50, uEdge));
    col = mix(col, goldenAmber, smoothstep(0.42, 0.78, uEdge));
    col = mix(col, honeyCream, pow(e, 2.6) * 0.85);

    // Subtle golden shimmer sand grains concentrated along glowing outer rim
    let grain = clayNoise3(clayRot(in.localPos) * 58.0 + vec3<f32>(0.0, -time * 0.8, 0.0));
    let sparkle = smoothstep(0.76, 0.95, grain) * smoothstep(0.45, 0.85, e);
    col += honeyCream * sparkle * 0.45;

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 8: CATHODE (Retro CRT Phosphor Scanlines — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeCathode(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.04), vec3<f32>(1.0));

    let scanCoord = in.worldPos.y * 34.0 - time * 1.1;
    let fw = max(fwidth(scanCoord), 0.02);
    let bar = 1.0 - smoothstep(0.28 - fw, 0.28 + fw, abs(fract(scanCoord) - 0.5));

    let lit = smoothstep(-0.3, 0.6, dot(N, normalize(vec3<f32>(-0.3, 0.5, 0.8))));
    let baseGlow = mix(pigment * 0.90, mix(pigment, vec3<f32>(0.94, 1.0, 0.78), 0.36), lit);

    let sweepY = fract(-time * 0.28) * 1.8 - 0.9;
    let sweep = exp(-pow((in.worldPos.y - sweepY) * 5.0, 2.0)) * 0.22;

    var col = (baseGlow + mix(pigment, vec3<f32>(1.0), 0.45) * sweep)
        * mix(0.50, 1.08, bar)
        * mix(0.58, 1.0, ao);

    let rim = pow(1.0 - ndotv, 2.8) * 0.45;
    col += mix(pigment, vec3<f32>(0.95, 1.0, 0.88), 0.5) * rim;

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 9: TITANIUM (Sleek Liquid-Satin Dark Titanium — Fixed Original)
// -----------------------------------------------------------------------------
fn shadeTitanium(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let p = in.localPos;

    // Ultra-fine clean horizontal anisotropic brushed sheen
    let brush = (clayNoise3(vec3<f32>(p.x * 8.0, p.y * 95.0, p.z * 8.0)) - 0.5) * 0.014;
    let Nb = normalize(N + vec3<f32>(brush * 0.4, brush, brush * 0.4));

    let R = reflect(-V, Nb);
    let studioDark = vec3<f32>(0.09, 0.095, 0.125);
    let studioMid = vec3<f32>(0.30, 0.31, 0.36);
    let studioDome = vec3<f32>(0.88, 0.90, 0.96);
    let envT = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
    var col = mix(studioDark, studioMid, smoothstep(0.16, 0.68, envT));
    col = mix(col, studioDome, smoothstep(0.74, 0.99, envT) * 0.42);

    let keyDir = normalize(vec3<f32>(-0.52, 0.72, 0.46));
    let rimDir = normalize(vec3<f32>(0.62, -0.35, 0.70));
    let Hkey = normalize(keyDir + V);
    let Hrim = normalize(rimDir + V);

    col += studioDome * (pow(max(dot(Nb, Hkey), 0.0), 22.0) * 0.40 + pow(max(dot(Nb, Hkey), 0.0), 64.0) * 0.32);
    col += vec3<f32>(0.78, 0.82, 0.92) * pow(max(dot(Nb, Hrim), 0.0), 18.0) * 0.20;

    // Smooth dark titanium crevice occlusion + razor-crisp silver contour
    col *= mix(0.32, 1.0, ao);
    col += vec3<f32>(0.92, 0.95, 1.0) * pow(1.0 - ndotv, 4.2) * 0.65 * mix(0.45, 1.0, ao);

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 11: AURORA (Deep Midnight Core + Misty Polar Rim — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeAurora(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.02), vec3<f32>(1.0));

    let coreCol = vec3<f32>(0.014, 0.018, 0.036) + pigment * 0.035;
    let rimMist = pow(1.0 - ndotv, 1.80);
    let rimGlow = pow(1.0 - ndotv, 3.80);

    let indigoShift = hueShift(pigment, -0.35);
    let icyWhite = mix(pigment, vec3<f32>(0.90, 0.96, 1.0), 0.68);
    let sweep = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    let auroraCol = mix(mix(indigoShift, pigment, smoothstep(0.15, 0.65, sweep)), icyWhite, smoothstep(0.55, 0.95, sweep));
    let wave = 0.85 + 0.25 * sin(time * 1.6 + in.worldPos.x * 2.4 - in.worldPos.y * 1.8);

    var col = coreCol;
    col += auroraCol * (rimMist * 0.58 + rimGlow * 0.95) * wave * mix(0.45, 1.0, ao);
    col += vec3<f32>(0.94, 0.98, 1.0) * rimGlow * 0.36 * ao;

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 12: SUNSET (Translucent Golden-Orange Sunset Neon — Fixed Original)
// -----------------------------------------------------------------------------
fn shadeSunset(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);

    let t = smoothstep(-0.38, 0.36, in.localPos.y + in.localPos.x * 0.14);
    let lowOrange = vec3<f32>(1.0, 0.40, 0.04);
    let midAmber = vec3<f32>(1.0, 0.72, 0.18);
    let topCream = vec3<f32>(1.0, 0.92, 0.56);

    var base = mix(lowOrange, midAmber, smoothstep(0.0, 0.55, t));
    base = mix(base, topCream, smoothstep(0.45, 1.0, t));
    var col = mix(vec3<f32>(0.82, 0.24, 0.02), base, mix(0.35, 1.0, ao));

    let keyDir = normalize(vec3<f32>(-0.48, 0.72, 0.50));
    let Hkey = normalize(keyDir + V);
    col += vec3<f32>(1.0, 0.98, 0.88) * pow(max(dot(N, Hkey), 0.0), 22.0) * 0.36 * ao;

    // Blazing incandescent golden-white neon Fresnel rim
    let rimGold = pow(1.0 - ndotv, 1.75) * 0.55;
    let rimWhite = pow(1.0 - ndotv, 3.8) * 0.85;
    col = mix(col, vec3<f32>(1.0, 0.86, 0.38), clamp(rimGold, 0.0, 0.72));
    col += vec3<f32>(1.0, 0.97, 0.80) * rimWhite * mix(0.45, 1.0, ao);

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 13: SQUISH (Smoky Plum Jelly w/ Floating Yellow Star Core — Fixed Original)
// -----------------------------------------------------------------------------
fn shadeSquish(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let time = u.cameraTime.w;

    // Smoky dark plum-eggplant jelly interior
    var col = vec3<f32>(0.06, 0.035, 0.085) * mix(0.65, 1.15, ao);

    // Suspended glowing butter-yellow 4-lobe star core inside palm
    let coreCenter = vec3<f32>(-0.02, -0.10 + 0.03 * sin(time * 1.8), 0.0);
    let d = in.localPos - coreCenter;
    let ang = atan2(d.y, d.x);
    let rXY = length(d.xy) / (1.0 + 0.20 * cos(ang * 4.0 + 0.6));
    let r3 = length(vec2<f32>(rXY, d.z * 0.6));
    let coreMask = exp(-pow(r3 / 0.26, 2.2)) * smoothstep(0.18, 0.72, ndotv);
    let coreCol = mix(vec3<f32>(0.98, 0.68, 0.36), vec3<f32>(1.0, 0.94, 0.46), coreMask);
    col = mix(col, coreCol * 1.05, clamp(coreMask * 0.92, 0.0, 0.92));

    // Plump dusty-orchid translucent Fresnel shell
    let fresSoft = pow(1.0 - ndotv, 1.65);
    let fresEdge = pow(1.0 - ndotv, 3.6);
    col = mix(col, vec3<f32>(0.84, 0.48, 0.78), clamp(fresSoft * 0.74, 0.0, 0.82));
    col += vec3<f32>(0.96, 0.78, 0.92) * fresEdge * 0.56 * mix(0.45, 1.0, ao);

    // Soft glossy silicone catchlight over the jelly surface
    let keyDir = normalize(vec3<f32>(-0.46, 0.72, 0.52));
    let Hkey = normalize(keyDir + V);
    col += vec3<f32>(1.0, 0.96, 1.0) * pow(max(dot(N, Hkey), 0.0), 24.0) * 0.28 * ao;

    return vec4<f32>(col * wristFade, wristFade);
}

// -----------------------------------------------------------------------------
// Material 14: TOON (Flat Pop-Art Cel Shading + Contrasting Violet Outline — Customizable Color)
// -----------------------------------------------------------------------------
fn shadeToon(in: VertexOut, N: vec3<f32>, V: vec3<f32>, ndotv: f32) -> vec4<f32> {
    let wristFade = smoothstep(0.02, 0.34, in.mask.x);
    let ao = smoothstep(0.06, 0.94, in.mask.z);
    let pigment = clamp(u.primaryColor.rgb, vec3<f32>(0.04), vec3<f32>(1.0));

    let keyDir = normalize(vec3<f32>(-0.45, 0.65, 0.60));
    let cel = smoothstep(-0.34, -0.24, dot(N, keyDir));
    let aoStep = smoothstep(0.22, 0.30, ao);
    let fillCol = mix(pigment * 0.82, pigment * 1.02, cel * aoStep);

    // Punchy contrasting comic outline (electric violet for acid-lime #A8EA3A)
    let shifted = hueShift(pigment, 2.75);
    let outlineCol = clamp(pow(max(shifted, vec3<f32>(0.02)), vec3<f32>(0.82)) * 1.15, vec3<f32>(0.0), vec3<f32>(1.0));
    let whiteCol = vec3<f32>(0.99, 1.0, 0.98);

    // Clean 3-zone graphic sticker bands: bold violet outer border -> crisp white inner line -> flat cel fill
    let innerWhite = smoothstep(0.35, 0.38, ndotv) * (1.0 - smoothstep(0.43, 0.46, ndotv));
    var col = mix(fillCol, whiteCol, innerWhite * 0.92);
    let bodyMask = smoothstep(0.33, 0.37, ndotv);
    col = mix(outlineCol, col, bodyMask);

    return vec4<f32>(col * wristFade, wristFade);
}

@fragment
fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {
    let N = normalize(in.worldNormal);
    let V = normalize(u.cameraTime.xyz - in.worldPos);
    let ndotv = clamp(dot(N, V), 0.0, 1.0);
    let matIdx = i32(round(u.params.x));

    var outCol: vec4<f32>;
    if (matIdx == 1)       { outCol = shadeFrosted(in, N, V, ndotv); }
    else if (matIdx == 2)  { outCol = shadeMetal(in, N, V, ndotv); }
    else if (matIdx == 3)  { outCol = shadePlasticine(in, N, V, ndotv); }
    else if (matIdx == 4)  { outCol = shadeCandy(in, N, V, ndotv); }
    else if (matIdx == 5)  { outCol = shadeGlitter(in, N, V, ndotv); }
    else if (matIdx == 6)  { outCol = shadeMembrane(in, N, V, ndotv); }
    else if (matIdx == 7)  { outCol = shadeQuicksand(in, N, V, ndotv); }
    else if (matIdx == 8)  { outCol = shadeCathode(in, N, V, ndotv); }
    else if (matIdx == 9)  { outCol = shadeTitanium(in, N, V, ndotv); }
    else if (matIdx == 10) { outCol = shadeClay(in, N, V, ndotv); }
    else if (matIdx == 11) { outCol = shadeAurora(in, N, V, ndotv); }
    else if (matIdx == 12) { outCol = shadeSunset(in, N, V, ndotv); }
    else if (matIdx == 13) { outCol = shadeSquish(in, N, V, ndotv); }
    else if (matIdx == 14) { outCol = shadeToon(in, N, V, ndotv); }
    else                   { outCol = shadeThermal(in, N, V, ndotv); }
    return outCol;
}

// -----------------------------------------------------------------------------
// Standalone 3D Floating Concentric Listening Rings (Front of Hand, 虎口 Funnel)
// -----------------------------------------------------------------------------
struct RingVertexOut {
    @builtin(position) clipPos: vec4<f32>,
    @location(0) ringCoord: vec2<f32>,
    @location(1) ringPhase: f32,
};

@vertex
fn vs_ring(@builtin(vertex_index) vid: u32) -> RingVertexOut {
    let ringIdx = vid / 6u;
    let cornerIdx = vid % 6u;
    var q: vec2<f32>;
    switch cornerIdx {
        case 0u: { q = vec2<f32>(-0.54, -0.54); }
        case 1u: { q = vec2<f32>( 0.54, -0.54); }
        case 2u: { q = vec2<f32>( 0.54,  0.54); }
        case 3u: { q = vec2<f32>(-0.54, -0.54); }
        case 4u: { q = vec2<f32>( 0.54,  0.54); }
        default: { q = vec2<f32>(-0.54,  0.54); }
    }

    let time = u.cameraTime.w;
    let intensity = u.params.z;
    let speed = 0.48 + 0.18 * intensity;
    let p = fract(time * speed + f32(ringIdx) * 0.3333333);
    let easeP = pow(p, 1.08);

    // Front-left 3D cone converging rightward into the 虎口 notch
    let baseCenter = vec3<f32>(0.24, -0.02, 0.24);
    let nAxis = vec3<f32>(-0.640, -0.080, 0.764);
    let uAxis = vec3<f32>(0.767, 0.000, 0.642);
    let vAxis = vec3<f32>(-0.051, 0.997, 0.061);
    let funnelOffset = mix(0.24, 0.0, easeP);

    let localP = baseCenter + nAxis * funnelOffset + uAxis * q.x + vAxis * q.y;
    let worldPos = u.model * vec4<f32>(localP, 1.0);

    var out: RingVertexOut;
    out.clipPos = u.viewProj * worldPos;
    out.ringCoord = q;
    out.ringPhase = p;
    return out;
}

fn listeningRingColor(matIdx: i32, primaryRgb: vec3<f32>) -> vec3<f32> {
    if (matIdx == 0) {
        return vec3<f32>(0.32, 0.96, 0.92); // thermal: crisp cyan-mint
    }
    if (matIdx == 2 || matIdx == 9) {
        return vec3<f32>(0.68, 0.86, 1.00); // metal / titanium: cool silver-sky
    }
    if (matIdx == 7 || matIdx == 12) {
        return vec3<f32>(1.00, 0.82, 0.36); // quicksand / sunset: warm gold
    }
    if (matIdx == 13) {
        return vec3<f32>(0.94, 0.60, 0.98); // squish: luminous orchid
    }
    if (matIdx == 10) {
        return vec3<f32>(0.18, 0.58, 0.98); // clay: vivid sky-cobalt
    }
    return mix(clamp(primaryRgb, vec3<f32>(0.08), vec3<f32>(1.0)), vec3<f32>(0.96, 0.99, 1.0), 0.26);
}

@fragment
fn fs_ring(in: RingVertexOut) -> @location(0) vec4<f32> {
    let listenAlpha = u.primaryColor.w;
    let q = in.ringCoord;
    let dist = length(q);
    let edgeMask = 1.0 - smoothstep(0.47, 0.53, dist);
    let p = in.ringPhase;
    let easeP = pow(p, 1.08);
    let intensity = u.params.z;

    let rMax = mix(0.40, 0.36, u.params.w);
    let rMin = 0.055;
    let r = mix(rMax, rMin, easeP);

    // Near-camera perspective cue: positive q.x is nearer the camera (uAxis.z > 0)
    let nearCue = clamp(0.5 + 0.5 * (q.x / max(r, 0.04)), 0.0, 1.0);
    let halfW = mix(0.0065, 0.0095, p) * mix(0.86, 1.14, nearCue);
    let nearBoost = mix(0.76, 1.16, nearCue);

    let d = abs(dist - r);
    let core = smoothstep(halfW * 2.1, halfW * 0.42, d);
    let halo = exp(-pow(d / 0.026, 2.0)) * 0.34;
    let env = smoothstep(0.0, 0.20, p) * (1.0 - smoothstep(0.78, 1.0, p));

    let baseCol = listeningRingColor(i32(round(u.params.x)), u.primaryColor.rgb);
    let finalCol = mix(baseCol, vec3<f32>(1.0, 1.0, 1.0), clamp(core * 0.30, 0.0, 0.34));
    let alpha = clamp((core * 0.90 + halo * 0.42) * env * nearBoost * listenAlpha * edgeMask * (0.76 + 0.24 * intensity), 0.0, 0.94);
    return vec4<f32>(finalCol * alpha, alpha);
}
