/**
 * Lightweight WebGL2 HBIN v1 live preview engine.
 *
 * Used automatically as a seamless dev/preview fallback when the signed Rive
 * `.riv` file (`sq_palma.riv`) has not yet been published via `rive login && pnpm rive:publish`.
 *
 * Runs the EXACT same `hand.hbin` binary asset, 20-bone FK + Quaternion Slerp Crossfade,
 * and 1:1 ported 15-material GLSL 300 es shaders (thermal / frosted / metal / plasticine /
 * candy / glitter / membrane / quicksand / cathode / titanium / clay / aurora / sunset / squish / toon)
 * as `rive-project/scripts/hand_node.as` + `rive-project/shaders/hand.wgsl`.
 */

const VERT_SRC = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in uvec4 aJoints;
layout(location = 3) in vec4 aWeights;
layout(location = 4) in vec4 aMask;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uSkinMats[24];

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec4 vMask;
out vec3 vLocalPos;

void main() {
  float wSum = max(aWeights.x + aWeights.y + aWeights.z + aWeights.w, 0.0001);
  vec4 nw = aWeights / wSum;

  mat4 skinMat =
      uSkinMats[min(aJoints.x, 23u)] * nw.x +
      uSkinMats[min(aJoints.y, 23u)] * nw.y +
      uSkinMats[min(aJoints.z, 23u)] * nw.z +
      uSkinMats[min(aJoints.w, 23u)] * nw.w;

  vec4 skinnedPos = skinMat * vec4(aPosition, 1.0);
  vec3 skinnedNorm = (skinMat * vec4(aNormal, 0.0)).xyz;

  vec4 worldPos4 = uModel * skinnedPos;
  vWorldPos = worldPos4.xyz;
  vWorldNormal = normalize((uModel * vec4(skinnedNorm, 0.0)).xyz);
  vMask = aMask;
  vLocalPos = skinnedPos.xyz;
  gl_Position = uViewProj * worldPos4;
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec4 vMask;
in vec3 vLocalPos;

uniform vec4 uCameraTime;
uniform vec4 uParams;
uniform vec4 uPointerPulse;
uniform vec4 uPrimaryColor;
uniform sampler2D uMatcap;
uniform sampler2D uMetalMatcap;

out vec4 fragColor;

vec3 thermalPalette(float tRaw) {
  float t = clamp(tRaw, 0.0, 1.0);
  vec3 c0 = vec3(0.035, 0.045, 0.22);
  vec3 c1 = vec3(0.12,  0.24,  0.76);
  vec3 c2 = vec3(0.18,  0.78,  0.94);
  vec3 c3 = vec3(0.54,  0.94,  0.46);
  vec3 c4 = vec3(0.98,  0.86,  0.30);
  vec3 c5 = vec3(0.96,  0.42,  0.36);
  vec3 c6 = vec3(0.88,  0.32,  0.74);
  float s = t * 6.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  if (s < 5.0) return mix(c4, c5, s - 4.0);
  return mix(c5, c6, s - 5.0);
}

vec4 shadeThermal(vec3 N, vec3 V, float ndotv) {
  float time = uCameraTime.w;
  int state = int(round(uParams.y));
  float intensity = uParams.z;
  float compact = uParams.w;
  vec2 cursor = uPointerPulse.xy;
  float pulse = uPointerPulse.w;

  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float tipHeat = vMask.y;
  float ao = vMask.z;
  float fingerNorm = vMask.w;

  vec3 p = vWorldPos;
  vec2 palmCoord = (vLocalPos.xy - vec2(0.0, -0.06)) / vec2(0.34, 0.28);
  float palmHeat = exp(-dot(palmCoord, palmCoord) * 1.3);
  float wx = p.x + 0.22 * sin(p.y * 2.6 + time * 0.75);
  float wy = p.y + 0.20 * cos(p.x * 2.4 - time * 0.65);
  float flow = 0.50
      + 0.24 * sin(wy * 2.5 - time * (0.9 + intensity * 1.1) + wx * 1.6)
      + 0.16 * cos(wx * 3.1 + p.z * 2.6 + time * 0.7)
      + 0.10 * sin((wx - wy) * 3.8 + time * 1.25);

  float softDir = dot(N, normalize(vec3(0.22, 0.48, 0.85))) * 0.5 + 0.5;
  float sculpt = mix(0.02, 0.42, pow(softDir, 1.85));

  float cursorActive = smoothstep(0.02, 0.18, length(cursor));
  float pDist = length(p.xy - vec2(cursor.x * 0.65, cursor.y * 0.65));
  float ripple = sin(pDist * 13.0 - time * 5.0) * exp(-pDist * 2.5) * 0.18 * cursorActive;

  float heat = flow * 0.36 + sculpt * 0.55 + ripple;
  if (state == 0) {
    float gradY = smoothstep(-0.85, 0.78, p.y);
    heat = 0.04 + sculpt * 0.34 + flow * 0.18 + palmHeat * 0.18 + tipHeat * (0.34 + 0.12 * gradY) + ripple;
  } else if (state == 1) {
    float calmBreath = 0.5 + 0.5 * sin(time * 2.6);
    heat = 0.06 + sculpt * 0.28 + flow * 0.16
        + palmHeat * (0.28 + 0.16 * intensity * (0.65 + 0.35 * calmBreath))
        + tipHeat * 0.20 + ripple;
  } else if (state == 2) {
    float fingerPulse = 0.5 + 0.5 * sin(time * 4.8 - fingerNorm * 6.283);
    heat = 0.04 + sculpt * 0.28 + flow * 0.16 + tipHeat * (0.42 + 0.32 * fingerPulse * intensity) + palmHeat * 0.16 + ripple;
  } else if (state == 3) {
    float sweepY = fract(time * 0.72) * 2.2 - 1.05;
    float band = exp(-pow((p.y - sweepY) * 4.6, 2.0));
    heat = 0.06 + sculpt * 0.30 + flow * 0.16 + band * 0.74 + ripple;
  } else if (state == 4) {
    float radialFocus = smoothstep(-0.14, 0.16, p.x);
    float activeTip = tipHeat * mix(1.0 - smoothstep(0.58, 0.82, fingerNorm), radialFocus, 0.55);
    heat = 0.05 + sculpt * 0.26 + activeTip * (0.66 + 0.18 * sin(time * 5.0)) + ripple;
  } else if (state == 5) {
    float surge = 0.5 + 0.5 * sin(p.y * 4.4 - time * (3.2 + intensity * 2.4) + p.x * 1.5);
    heat = 0.10 + sculpt * 0.26 + surge * 0.48 + tipHeat * 0.22 + ripple;
  } else if (state == 6) {
    heat = 0.06 + sculpt * 0.24 + (palmHeat * 0.38 + tipHeat * 0.40) * (0.94 + 0.06 * sin(time * 1.1)) + ripple;
  } else if (state == 7) {
    float phase = uPointerPulse.z;
    float snapT = clamp((phase - 0.35) / 0.38, 0.0, 1.0);
    float snapEnv = smoothstep(0.34, 0.40, phase) * (1.0 - smoothstep(0.55, 0.92, phase));
    float ringDist = length(p.xy - vec2(0.18, 0.16));
    float shockRing = exp(-pow((ringDist - snapT * 1.15) * 4.5, 2.0)) * snapEnv;
    float prePinch = tipHeat * smoothstep(0.05, 0.34, phase) * (1.0 - smoothstep(0.35, 0.46, phase));
    heat = clamp(0.10 + sculpt * 0.24 + prePinch * 0.44 + shockRing * 0.52 + palmHeat * 0.18 + ripple, 0.0, 0.74);
  } else if (state == 8) {
    float errPulse = 0.5 + 0.5 * sin(time * 4.5);
    heat = 0.16 + sculpt * 0.22 + (0.44 + 0.28 * errPulse) * (0.40 + 0.60 * (tipHeat + palmHeat)) + ripple;
  } else if (state == 9) {
    float phase = uPointerPulse.z;
    float targetPhase = 0.22 + (1.0 - fingerNorm) * 0.38;
    float beatDist = phase - targetPhase;
    float fingerWave = exp(-pow(beatDist / 0.095, 2.0));
    heat = 0.08 + sculpt * 0.28 + flow * 0.14 + tipHeat * (0.20 + 0.56 * fingerWave * (0.65 + 0.35 * intensity)) + ripple;
  }

  vec3 col = thermalPalette(heat);
  col *= mix(0.42, 1.08, pow(ndotv, 0.72)) * mix(0.84, 1.0, ao);

  float rimPower = mix(3.1, 2.1, compact);
  float fresnel = pow(1.0 - ndotv, rimPower);
  vec3 rimColor = mix(vec3(0.38, 1.00, 0.54), vec3(1.00, 0.36, 0.58), smoothstep(0.46, 0.84, heat));
  col = mix(col, rimColor, clamp(fresnel * mix(1.15, 1.50, compact), 0.0, 0.95));

  return vec4(col * wristFade, wristFade);
}

vec4 shadeClay(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  vec3 camFwd = normalize(uCameraTime.xyz);
  vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), camFwd));
  vec3 camUp = cross(camFwd, camRight);
  vec2 vn = vec2(dot(N, camRight), dot(N, camUp));
  vec2 matcapUV = clamp(vec2(vn.x * 0.46 + 0.5, 0.5 - vn.y * 0.46), vec2(0.03), vec2(0.97));
  vec3 mc = texture(uMatcap, matcapUV).rgb;
  vec3 tintRatio = uPrimaryColor.rgb / vec3(0.94, 0.85, 0.82);
  vec3 col = mc * mix(vec3(1.0), tintRatio, 0.80);
  float ao = smoothstep(0.08, 0.92, vMask.z);
  vec3 clayCrease = mix(vec3(0.76, 0.64, 0.62), vec3(1.0), ao);
  col *= clayCrease;
  float velvetRim = pow(1.0 - ndotv, 3.2) * 0.10;
  col += vec3(1.0, 0.96, 0.94) * velvetRim * ao;
  if (int(round(uParams.y)) == 8) {
    col = mix(col, vec3(0.96, 0.44, 0.48), 0.18 * (0.5 + 0.5 * sin(uCameraTime.w * 4.5)));
  }
  return vec4(col * wristFade, wristFade);
}

vec4 shadeFrosted(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float tip = vMask.y;
  float time = uCameraTime.w;
  float intensity = uParams.z;

  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.02), vec3(1.0));
  vec3 milkBase = mix(vec3(0.995, 0.992, 0.990), pigment, 0.04);

  float gradRaw = smoothstep(-0.46, 0.14, vLocalPos.y + vLocalPos.x * 0.14);
  float gradT = clamp(mix(gradRaw, 1.0, tip * 0.32), 0.0, 1.0);
  vec3 baseAlbedo = mix(milkBase, pigment, gradT);

  float coreExp = mix(1.04, 1.45, gradT);
  vec3 thickCore = pow(max(baseAlbedo, vec3(0.015)), vec3(coreExp));
  vec3 body = mix(baseAlbedo * mix(1.0, 0.96, gradT), thickCore * mix(1.0, 0.92, gradT), pow(ndotv, 1.1));

  vec3 deepCrevice = pow(max(baseAlbedo, vec3(0.015)), vec3(mix(1.12, 1.78, gradT))) * mix(0.88, 0.62, gradT);
  body = mix(deepCrevice, body, mix(mix(0.65, 0.24, gradT), 1.0, ao));

  vec3 keyDir = normalize(vec3(-0.46, 0.72, 0.52));
  vec3 backDir = normalize(vec3(0.62, 0.42, -0.66));
  vec3 bounceDir = normalize(vec3(0.15, -0.86, 0.48));

  float wrapKey = clamp((dot(N, keyDir) + 0.84) / 1.84, 0.0, 1.0);
  float wrapBounce = clamp((dot(N, bounceDir) + 0.65) / 1.65, 0.0, 1.0);
  float hemi = N.y * 0.5 + 0.5;

  float baseAmbient = mix(0.82, 0.36, gradT);
  float keyGain = mix(0.18, 0.46, gradT);
  float bounceGain = mix(0.06, 0.14, gradT);

  float backDot = clamp(dot(V, normalize(-backDir + N * 0.50)), 0.0, 1.0);
  float sssMask = pow(backDot, 2.2) * (0.28 + 0.55 * (1.0 - ndotv));
  float breath = 0.96 + 0.08 * intensity * (0.5 + 0.5 * sin(time * 2.4 - vWorldPos.y * 2.0));
  vec3 sssCol = mix(baseAlbedo, vec3(1.0, 0.99, 0.98), 0.24)
      * (sssMask * mix(0.08, 0.34, gradT) + tip * (1.0 - ndotv) * 0.16) * breath;

  vec3 col = body * (baseAmbient + wrapKey * keyGain + wrapBounce * bounceGain + hemi * 0.04) + sssCol;

  float fresnelSoft = pow(1.0 - ndotv, 1.85);
  float fresnelEdge = pow(1.0 - ndotv, 3.8);
  float litEdge = clamp(dot(N, keyDir) * 0.5 + 0.55, 0.0, 1.0);
  vec3 frostLit = mix(baseAlbedo, vec3(0.995, 0.993, 0.990), mix(0.85, 0.60, gradT));
  vec3 frostShadow = mix(baseAlbedo * mix(0.92, 0.78, gradT), vec3(0.88, 0.88, 0.89), 0.48);
  vec3 frostTint = mix(frostShadow, frostLit, litEdge);
  col = mix(col, frostTint, clamp(fresnelSoft * 0.50 + fresnelEdge * 0.26, 0.0, 0.74));

  vec3 Hkey = normalize(keyDir + V);
  float specBroad = pow(max(dot(N, Hkey), 0.0), 9.0) * mix(0.06, 0.18, gradT);
  vec3 Hfill = normalize(normalize(vec3(0.55, 0.30, 0.78)) + V);
  float specFill = pow(max(dot(N, Hfill), 0.0), 10.0) * mix(0.03, 0.08, gradT);
  col += vec3(1.0, 0.998, 0.995) * specBroad * mix(0.35, 1.0, ao);
  col += mix(baseAlbedo, vec3(0.98), 0.52) * specFill * ao;

  vec3 over = max(col - vec3(0.90), vec3(0.0));
  col = col - over * (over / (over + vec3(0.55)));

  float alpha = clamp(mix(0.93, 0.995, fresnelSoft), 0.0, 1.0) * wristFade;
  return vec4(col * alpha, alpha);
}

float metalHash3(vec3 p) {
  vec3 q = fract(p * 0.1031);
  float d = dot(q, q.yzx + vec3(33.33));
  return fract((q.x + q.y) * q.z + d);
}

float metalNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = metalHash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = metalHash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = metalHash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = metalHash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = metalHash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = metalHash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = metalHash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = metalHash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

vec4 shadeMetal(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);

  vec3 p = vLocalPos;
  float g1 = metalNoise3(vec3(p.x * 26.0, p.y * 8.0, p.z * 26.0)) - 0.5;
  float g2 = metalNoise3(vec3(p.x * 58.0, p.y * 58.0, p.z * 18.0)) - 0.5;
  float g3 = metalNoise3(vec3(p.x * 16.0 + 4.3, p.y * 42.0, p.z * 42.0)) - 0.5;
  vec3 bump = vec3(g1 * 0.65 + g2 * 0.35, g3 * 0.65 + g2 * 0.35, g1 * 0.45 - g3 * 0.45);
  vec3 Nb = normalize(N + bump * 0.048);

  vec3 camFwd = normalize(uCameraTime.xyz);
  vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), camFwd));
  vec3 camUp = cross(camFwd, camRight);
  vec2 vn = vec2(dot(Nb, camRight), dot(Nb, camUp));
  vec2 matcapUV = clamp(
      vec2(vn.x * 0.472 + 0.5, 0.5 - vn.y * 0.472),
      vec2(0.025),
      vec2(0.975)
  );
  vec3 col = texture(uMetalMatcap, matcapUV).rgb;

  float microWear = 0.95 + (g1 * 0.5 + g2 * 0.5) * 0.14;
  col *= microWear * mix(vec3(0.30, 0.31, 0.33), vec3(1.0), ao);

  float edgeSheen = pow(1.0 - ndotv, 4.0) * 0.16 * ao;
  col += vec3(0.88, 0.91, 0.95) * edgeSheen;

  return vec4(col * wristFade, wristFade);
}

vec3 hueShift(vec3 col, float angle) {
  vec3 k = vec3(0.57735027);
  float c = cos(angle);
  float s = sin(angle);
  return clamp(col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c), vec3(0.0), vec3(1.0));
}

float clayHash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float clayNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = clayHash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = clayHash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = clayHash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = clayHash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = clayHash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = clayHash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = clayHash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = clayHash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

vec3 clayRot(vec3 p) {
  return vec3(
      0.00 * p.x + 0.80 * p.y + 0.60 * p.z,
     -0.80 * p.x + 0.36 * p.y - 0.48 * p.z,
     -0.60 * p.x - 0.48 * p.y + 0.64 * p.z
  );
}

float clayHeight(vec3 p) {
  vec3 p1 = p * 5.6;
  float d1 = clayNoise3(p1);
  vec3 p2 = clayRot(p * 11.5) + vec3(d1 * 0.45, -d1 * 0.35, d1 * 0.30);
  float d2 = clayNoise3(p2);
  vec3 p3 = clayRot(clayRot(p * 24.0)) + vec3(2.7, -1.9, 4.1);
  float d3 = clayNoise3(p3);
  return d1 * 0.62 + d2 * 0.28 + d3 * 0.10;
}

vec4 shadePlasticine(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.05, 0.94, vMask.z);
  vec3 p = vLocalPos;

  float eps = 0.020;
  float h0 = clayHeight(p);
  float gx = clayHeight(p + vec3(eps, 0.0, 0.0)) - h0;
  float gy = clayHeight(p + vec3(0.0, eps, 0.0)) - h0;
  float gz = clayHeight(p + vec3(0.0, 0.0, eps)) - h0;
  float finePore = clayNoise3(clayRot(p * 54.0) + vec3(7.3, 2.1, 5.9)) - 0.5;
  vec3 bump = vec3(gx, gy, gz) * 1.65 + vec3(finePore, -finePore, finePore * 0.6) * 0.016;
  vec3 Nb = normalize(N - bump);

  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.04), vec3(1.0));
  float speck = 0.97 + (h0 - 0.5) * 0.06 + finePore * 0.045;
  vec3 clayCol = pigment * speck;

  vec3 shadowCol = pow(max(clayCol, vec3(0.02)), vec3(1.48)) * 0.48;
  vec3 keyDir = normalize(vec3(-0.56, 0.72, 0.42));
  vec3 skyDir = normalize(vec3(0.58, 0.56, 0.36));
  vec3 bounceDir = normalize(vec3(0.05, -0.92, 0.38));

  float wrapKey = clamp((dot(Nb, keyDir) + 0.52) / 1.52, 0.0, 1.0);
  float wrapSky = clamp((dot(Nb, skyDir) + 0.35) / 1.35, 0.0, 1.0);
  float wrapBounce = clamp((dot(Nb, bounceDir) + 0.45) / 1.45, 0.0, 1.0);

  vec3 col = mix(shadowCol, clayCol * 0.99, smoothstep(0.04, 0.94, wrapKey));
  col += mix(clayCol, vec3(0.84, 0.92, 1.0), 0.28) * wrapSky * 0.11;
  col += mix(clayCol, vec3(1.0, 0.88, 0.64), 0.26) * wrapBounce * 0.13;

  vec3 deepFold = pow(max(clayCol, vec3(0.02)), vec3(1.56)) * 0.42;
  col = mix(deepFold, col, mix(0.26, 1.0, ao));

  vec3 Hkey = normalize(keyDir + V);
  float waxBroad = pow(max(dot(Nb, Hkey), 0.0), 14.0) * 0.13;
  float waxTight = pow(max(dot(Nb, Hkey), 0.0), 34.0) * 0.08;
  col += mix(clayCol, vec3(1.0, 0.985, 0.95), 0.64) * (waxBroad + waxTight) * mix(0.30, 1.0, ao);

  float rim = pow(1.0 - clamp(dot(Nb, V), 0.0, 1.0), 3.0) * 0.11;
  col += mix(clayCol, vec3(1.0, 0.98, 0.94), 0.50) * rim * ao;

  vec3 over = max(col - vec3(0.88), vec3(0.0));
  col = col - over * (over / (over + vec3(0.48)));

  return vec4(col * wristFade, wristFade);
}

vec4 shadeCandy(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;
  float intensity = uParams.z;

  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.03), vec3(1.0));
  vec3 hiHue = mix(hueShift(pigment, 0.44), vec3(1.0, 0.99, 0.98), 0.08);
  vec3 loHue = pow(max(hueShift(pigment, -0.48), vec3(0.02)), vec3(1.60)) * 0.56;

  vec3 keyDir = normalize(vec3(-0.54, 0.70, 0.47));
  vec3 bounceDir = normalize(vec3(0.48, -0.76, 0.44));

  float lit = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);
  float gradY = smoothstep(-0.58, 0.52, vLocalPos.y - vLocalPos.x * 0.25);
  float airMix = clamp(lit * 0.62 + gradY * 0.38, 0.0, 1.0);

  vec3 col = mix(loHue, pigment * 0.98, smoothstep(0.04, 0.54, airMix));
  col = mix(col, hiHue * 1.02, smoothstep(0.52, 0.98, airMix) * 0.56);
  col = mix(loHue * 0.66, col, mix(0.32, 1.0, ao));

  float bounce = pow(max(dot(N, bounceDir), 0.0), 1.9) * 0.20;
  col += hiHue * bounce;

  float rimBroad = pow(1.0 - ndotv, 1.85);
  float rimCrisp = pow(1.0 - ndotv, 4.0);
  float breath = 0.94 + 0.12 * intensity * (0.5 + 0.5 * sin(time * 2.6 - vWorldPos.y * 2.2));
  vec3 rimPastel = mix(hiHue, vec3(1.0, 0.99, 1.0), 0.56) * breath;
  col = mix(col, rimPastel, clamp(rimBroad * 0.54, 0.0, 0.68));
  col += mix(hiHue, vec3(1.0, 0.995, 1.0), 0.86) * rimCrisp * 0.95 * mix(0.45, 1.0, ao);

  vec3 Hkey = normalize(keyDir + V);
  float specAir = pow(max(dot(N, Hkey), 0.0), 16.0) * 0.16;
  float specPop = pow(max(dot(N, Hkey), 0.0), 46.0) * 0.18;
  col += mix(hiHue, vec3(1.0), 0.68) * (specAir + specPop) * mix(0.42, 1.0, ao);

  vec3 over = max(col - vec3(0.86), vec3(0.0));
  col = col - over * (over / (over + vec3(0.48)));

  return vec4(col * wristFade, wristFade);
}

vec3 glitterHash3v(vec3 p) {
  vec3 q = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(q) * 43758.5453);
}

vec4 shadeGlitter(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;
  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.03), vec3(1.0));

  vec3 colA = hueShift(pigment, 0.30);
  vec3 colB = hueShift(pigment, -0.22);
  float gradT = smoothstep(-0.55, 0.55, vLocalPos.y + vLocalPos.x * 0.35);
  vec3 base = mix(colB, colA, gradT);

  vec3 keyDir = normalize(vec3(-0.45, 0.68, 0.58));
  float wrapKey = clamp((dot(N, keyDir) + 0.65) / 1.65, 0.0, 1.0);
  vec3 col = base * (0.64 + 0.36 * wrapKey);

  vec3 pastelFold = pow(max(base, vec3(0.02)), vec3(1.35)) * 0.72;
  col = mix(pastelFold, col, mix(0.42, 1.0, ao));

  float fresSoft = pow(1.0 - ndotv, 1.75);
  float fresEdge = pow(1.0 - ndotv, 3.6);
  vec3 haloCol = mix(base, vec3(1.0), 0.76);
  col = mix(col, haloCol, clamp(fresSoft * 0.48 + fresEdge * 0.44, 0.0, 0.80));

  vec3 p1 = vLocalPos * 36.0;
  vec3 i1 = floor(p1);
  vec3 f1 = fract(p1);
  vec3 h1 = glitterHash3v(i1);
  float d1 = length(f1 - (vec3(0.18) + 0.64 * h1));
  float active1 = step(0.68, h1.z);
  float dot1 = (1.0 - smoothstep(0.05, 0.15, d1)) * active1;
  float twinkle = 0.55 + 0.45 * sin(time * 3.8 + h1.x * 50.0 + ndotv * 5.0);

  vec3 p2 = clayRot(vLocalPos) * 70.0;
  vec3 i2 = floor(p2);
  vec3 f2 = fract(p2);
  vec3 h2 = glitterHash3v(i2);
  float d2 = length(f2 - (vec3(0.18) + 0.64 * h2));
  float active2 = step(0.60, h2.z);
  float dot2 = (1.0 - smoothstep(0.06, 0.20, d2)) * active2 * 0.60;

  col += mix(base, vec3(1.0), 0.90) * clamp(dot1 * twinkle + dot2, 0.0, 1.15) * 0.85;

  vec3 Hkey = normalize(keyDir + V);
  col += vec3(1.0) * pow(max(dot(N, Hkey), 0.0), 28.0) * 0.24 * ao;

  return vec4(col * wristFade, wristFade);
}

vec4 shadeMembrane(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.02), vec3(1.0));
  vec3 keyDir = normalize(vec3(-0.42, 0.72, 0.55));

  vec3 deepCore = pow(max(pigment, vec3(0.02)), vec3(1.30)) * 0.72;
  vec3 glowTop = mix(pigment, vec3(0.90, 0.98, 1.0), 0.42);
  float bloomT = smoothstep(-0.45, 0.45, vLocalPos.y * 0.6 + dot(N, keyDir) * 0.5);
  vec3 col = mix(deepCore, glowTop, bloomT);

  col = mix(deepCore * 0.76, col, mix(0.45, 1.0, ao));

  float fresSoft = pow(1.0 - ndotv, 1.55);
  float fresEdge = pow(1.0 - ndotv, 3.4);
  vec3 shellCol = mix(pigment, vec3(0.92, 0.99, 1.0), 0.58);
  col = mix(col, shellCol, clamp(fresSoft * 0.58 + fresEdge * 0.32, 0.0, 0.84));
  col += mix(pigment, vec3(0.95, 1.0, 1.0), 0.45) * 0.18 * (1.0 - ndotv);

  vec3 Hkey = normalize(keyDir + V);
  col += vec3(0.96, 0.99, 1.0) * pow(max(dot(N, Hkey), 0.0), 14.0) * 0.18 * ao;

  float alpha = clamp(mix(0.86, 0.99, fresSoft), 0.0, 1.0) * wristFade;
  return vec4(col * alpha, alpha);
}

vec4 shadeQuicksand(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;

  float e = 1.0 - ndotv;
  float sand = (clayNoise3(vLocalPos * 26.0 - vec3(0.0, time * 0.55, 0.0)) - 0.5) * 0.10;
  float uEdge = clamp(e + sand * smoothstep(0.25, 0.85, e), 0.0, 1.0);

  vec3 darkCore = vec3(0.032, 0.032, 0.105) * mix(0.65, 1.10, ao);
  vec3 royalViolet = vec3(0.36, 0.26, 0.86);
  vec3 goldenAmber = vec3(1.0, 0.76, 0.22);
  vec3 honeyCream = vec3(1.0, 0.95, 0.70);

  vec3 col = mix(darkCore, royalViolet, smoothstep(0.18, 0.50, uEdge));
  col = mix(col, goldenAmber, smoothstep(0.42, 0.78, uEdge));
  col = mix(col, honeyCream, pow(e, 2.6) * 0.85);

  float grain = clayNoise3(clayRot(vLocalPos) * 58.0 + vec3(0.0, -time * 0.8, 0.0));
  float sparkle = smoothstep(0.76, 0.95, grain) * smoothstep(0.45, 0.85, e);
  col += honeyCream * sparkle * 0.45;

  return vec4(col * wristFade, wristFade);
}

vec4 shadeCathode(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;
  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.04), vec3(1.0));

  float scanCoord = vWorldPos.y * 34.0 - time * 1.1;
  float fw = max(fwidth(scanCoord), 0.02);
  float bar = 1.0 - smoothstep(0.28 - fw, 0.28 + fw, abs(fract(scanCoord) - 0.5));

  float lit = smoothstep(-0.3, 0.6, dot(N, normalize(vec3(-0.3, 0.5, 0.8))));
  vec3 baseGlow = mix(pigment * 0.90, mix(pigment, vec3(0.94, 1.0, 0.78), 0.36), lit);

  float sweepY = fract(-time * 0.28) * 1.8 - 0.9;
  float sweep = exp(-pow((vWorldPos.y - sweepY) * 5.0, 2.0)) * 0.22;

  vec3 col = (baseGlow + mix(pigment, vec3(1.0), 0.45) * sweep)
      * mix(0.50, 1.08, bar)
      * mix(0.58, 1.0, ao);

  float rim = pow(1.0 - ndotv, 2.8) * 0.45;
  col += mix(pigment, vec3(0.95, 1.0, 0.88), 0.5) * rim;

  return vec4(col * wristFade, wristFade);
}

vec4 shadeTitanium(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  vec3 p = vLocalPos;

  float brush = (clayNoise3(vec3(p.x * 8.0, p.y * 95.0, p.z * 8.0)) - 0.5) * 0.014;
  vec3 Nb = normalize(N + vec3(brush * 0.4, brush, brush * 0.4));

  vec3 R = reflect(-V, Nb);
  vec3 studioDark = vec3(0.09, 0.095, 0.125);
  vec3 studioMid = vec3(0.30, 0.31, 0.36);
  vec3 studioDome = vec3(0.88, 0.90, 0.96);
  float envT = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(studioDark, studioMid, smoothstep(0.16, 0.68, envT));
  col = mix(col, studioDome, smoothstep(0.74, 0.99, envT) * 0.42);

  vec3 keyDir = normalize(vec3(-0.52, 0.72, 0.46));
  vec3 rimDir = normalize(vec3(0.62, -0.35, 0.70));
  vec3 Hkey = normalize(keyDir + V);
  vec3 Hrim = normalize(rimDir + V);

  col += studioDome * (pow(max(dot(Nb, Hkey), 0.0), 22.0) * 0.40 + pow(max(dot(Nb, Hkey), 0.0), 64.0) * 0.32);
  col += vec3(0.78, 0.82, 0.92) * pow(max(dot(Nb, Hrim), 0.0), 18.0) * 0.20;

  col *= mix(0.32, 1.0, ao);
  col += vec3(0.92, 0.95, 1.0) * pow(1.0 - ndotv, 4.2) * 0.65 * mix(0.45, 1.0, ao);

  return vec4(col * wristFade, wristFade);
}

vec4 shadeAurora(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;
  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.02), vec3(1.0));

  vec3 coreCol = vec3(0.014, 0.018, 0.036) + pigment * 0.035;
  float rimMist = pow(1.0 - ndotv, 1.80);
  float rimGlow = pow(1.0 - ndotv, 3.80);

  vec3 indigoShift = hueShift(pigment, -0.35);
  vec3 icyWhite = mix(pigment, vec3(0.90, 0.96, 1.0), 0.68);
  float sweep = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 auroraCol = mix(mix(indigoShift, pigment, smoothstep(0.15, 0.65, sweep)), icyWhite, smoothstep(0.55, 0.95, sweep));
  float wave = 0.85 + 0.25 * sin(time * 1.6 + vWorldPos.x * 2.4 - vWorldPos.y * 1.8);

  vec3 col = coreCol;
  col += auroraCol * (rimMist * 0.58 + rimGlow * 0.95) * wave * mix(0.45, 1.0, ao);
  col += vec3(0.94, 0.98, 1.0) * rimGlow * 0.36 * ao;

  return vec4(col * wristFade, wristFade);
}

vec4 shadeSunset(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);

  float t = smoothstep(-0.38, 0.36, vLocalPos.y + vLocalPos.x * 0.14);
  vec3 lowOrange = vec3(1.0, 0.40, 0.04);
  vec3 midAmber = vec3(1.0, 0.72, 0.18);
  vec3 topCream = vec3(1.0, 0.92, 0.56);

  vec3 base = mix(lowOrange, midAmber, smoothstep(0.0, 0.55, t));
  base = mix(base, topCream, smoothstep(0.45, 1.0, t));
  vec3 col = mix(vec3(0.82, 0.24, 0.02), base, mix(0.35, 1.0, ao));

  vec3 keyDir = normalize(vec3(-0.48, 0.72, 0.50));
  vec3 Hkey = normalize(keyDir + V);
  col += vec3(1.0, 0.98, 0.88) * pow(max(dot(N, Hkey), 0.0), 22.0) * 0.36 * ao;

  float rimGold = pow(1.0 - ndotv, 1.75) * 0.55;
  float rimWhite = pow(1.0 - ndotv, 3.8) * 0.85;
  col = mix(col, vec3(1.0, 0.86, 0.38), clamp(rimGold, 0.0, 0.72));
  col += vec3(1.0, 0.97, 0.80) * rimWhite * mix(0.45, 1.0, ao);

  return vec4(col * wristFade, wristFade);
}

vec4 shadeSquish(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  float time = uCameraTime.w;

  vec3 col = vec3(0.06, 0.035, 0.085) * mix(0.65, 1.15, ao);

  vec3 coreCenter = vec3(-0.02, -0.10 + 0.03 * sin(time * 1.8), 0.0);
  vec3 d = vLocalPos - coreCenter;
  float ang = atan(d.y, d.x);
  float rXY = length(d.xy) / (1.0 + 0.20 * cos(ang * 4.0 + 0.6));
  float r3 = length(vec2(rXY, d.z * 0.6));
  float coreMask = exp(-pow(r3 / 0.26, 2.2)) * smoothstep(0.18, 0.72, ndotv);
  vec3 coreCol = mix(vec3(0.98, 0.68, 0.36), vec3(1.0, 0.94, 0.46), coreMask);
  col = mix(col, coreCol * 1.05, clamp(coreMask * 0.92, 0.0, 0.92));

  float fresSoft = pow(1.0 - ndotv, 1.65);
  float fresEdge = pow(1.0 - ndotv, 3.6);
  col = mix(col, vec3(0.84, 0.48, 0.78), clamp(fresSoft * 0.74, 0.0, 0.82));
  col += vec3(0.96, 0.78, 0.92) * fresEdge * 0.56 * mix(0.45, 1.0, ao);

  vec3 keyDir = normalize(vec3(-0.46, 0.72, 0.52));
  vec3 Hkey = normalize(keyDir + V);
  col += vec3(1.0, 0.96, 1.0) * pow(max(dot(N, Hkey), 0.0), 24.0) * 0.28 * ao;

  return vec4(col * wristFade, wristFade);
}

vec4 shadeToon(vec3 N, vec3 V, float ndotv) {
  float wristFade = smoothstep(0.02, 0.34, vMask.x);
  float ao = smoothstep(0.06, 0.94, vMask.z);
  vec3 pigment = clamp(uPrimaryColor.rgb, vec3(0.04), vec3(1.0));

  vec3 keyDir = normalize(vec3(-0.45, 0.65, 0.60));
  float cel = smoothstep(-0.34, -0.24, dot(N, keyDir));
  float aoStep = smoothstep(0.22, 0.30, ao);
  vec3 fillCol = mix(pigment * 0.82, pigment * 1.02, cel * aoStep);

  vec3 shifted = hueShift(pigment, 2.75);
  vec3 outlineCol = clamp(pow(max(shifted, vec3(0.02)), vec3(0.82)) * 1.15, vec3(0.0), vec3(1.0));
  vec3 whiteCol = vec3(0.99, 1.0, 0.98);

  float innerWhite = smoothstep(0.35, 0.38, ndotv) * (1.0 - smoothstep(0.43, 0.46, ndotv));
  vec3 col = mix(fillCol, whiteCol, innerWhite * 0.92);
  float bodyMask = smoothstep(0.33, 0.37, ndotv);
  col = mix(outlineCol, col, bodyMask);

  return vec4(col * wristFade, wristFade);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCameraTime.xyz - vWorldPos);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  int m = int(round(uParams.x));
  vec4 outCol;
  if (m == 1) outCol = shadeFrosted(N, V, ndotv);
  else if (m == 2) outCol = shadeMetal(N, V, ndotv);
  else if (m == 3) outCol = shadePlasticine(N, V, ndotv);
  else if (m == 4) outCol = shadeCandy(N, V, ndotv);
  else if (m == 5) outCol = shadeGlitter(N, V, ndotv);
  else if (m == 6) outCol = shadeMembrane(N, V, ndotv);
  else if (m == 7) outCol = shadeQuicksand(N, V, ndotv);
  else if (m == 8) outCol = shadeCathode(N, V, ndotv);
  else if (m == 9) outCol = shadeTitanium(N, V, ndotv);
  else if (m == 10) outCol = shadeClay(N, V, ndotv);
  else if (m == 11) outCol = shadeAurora(N, V, ndotv);
  else if (m == 12) outCol = shadeSunset(N, V, ndotv);
  else if (m == 13) outCol = shadeSquish(N, V, ndotv);
  else if (m == 14) outCol = shadeToon(N, V, ndotv);
  else outCol = shadeThermal(N, V, ndotv);
  fragColor = outCol;
}
`;

const RING_VERT_SRC = `#version 300 es
precision highp float;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform vec4 uCameraTime;
uniform vec4 uParams;

out vec2 vRingCoord;
out float vRingPhase;

void main() {
  int ringIdx = gl_VertexID / 6;
  int cornerIdx = gl_VertexID % 6;
  vec2 q;
  if (cornerIdx == 0) q = vec2(-0.54, -0.54);
  else if (cornerIdx == 1) q = vec2(0.54, -0.54);
  else if (cornerIdx == 2) q = vec2(0.54, 0.54);
  else if (cornerIdx == 3) q = vec2(-0.54, -0.54);
  else if (cornerIdx == 4) q = vec2(0.54, 0.54);
  else q = vec2(-0.54, 0.54);

  float time = uCameraTime.w;
  float intensity = uParams.z;
  float speed = 0.48 + 0.18 * intensity;
  float p = fract(time * speed + float(ringIdx) * 0.3333333);
  float easeP = pow(p, 1.08);

  vec3 baseCenter = vec3(0.24, -0.02, 0.24);
  vec3 nAxis = vec3(-0.640, -0.080, 0.764);
  vec3 uAxis = vec3(0.767, 0.000, 0.642);
  vec3 vAxis = vec3(-0.051, 0.997, 0.061);
  float funnelOffset = mix(0.24, 0.0, easeP);

  vec3 localP = baseCenter + nAxis * funnelOffset + uAxis * q.x + vAxis * q.y;
  vec4 worldPos = uModel * vec4(localP, 1.0);
  gl_Position = uViewProj * worldPos;
  vRingCoord = q;
  vRingPhase = p;
}
`;

const RING_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vRingCoord;
in float vRingPhase;

uniform vec4 uCameraTime;
uniform vec4 uParams;
uniform vec4 uPrimaryColor;

out vec4 fragColor;

vec3 listeningRingColor(int matIdx, vec3 primaryRgb) {
  if (matIdx == 0) return vec3(0.32, 0.96, 0.92);
  if (matIdx == 2 || matIdx == 9) return vec3(0.68, 0.86, 1.00);
  if (matIdx == 7 || matIdx == 12) return vec3(1.00, 0.82, 0.36);
  if (matIdx == 13) return vec3(0.94, 0.60, 0.98);
  if (matIdx == 10) return vec3(0.18, 0.58, 0.98);
  return mix(clamp(primaryRgb, vec3(0.08), vec3(1.0)), vec3(0.96, 0.99, 1.0), 0.26);
}

void main() {
  float listenAlpha = uPrimaryColor.a;
  vec2 q = vRingCoord;
  float dist = length(q);
  float edgeMask = 1.0 - smoothstep(0.47, 0.53, dist);
  float p = vRingPhase;
  float easeP = pow(p, 1.08);
  float intensity = uParams.z;

  float rMax = mix(0.40, 0.36, uParams.w);
  float rMin = 0.055;
  float r = mix(rMax, rMin, easeP);

  float nearCue = clamp(0.5 + 0.5 * (q.x / max(r, 0.04)), 0.0, 1.0);
  float halfW = mix(0.0065, 0.0095, p) * mix(0.86, 1.14, nearCue);
  float nearBoost = mix(0.76, 1.16, nearCue);

  float d = abs(dist - r);
  float core = smoothstep(halfW * 2.1, halfW * 0.42, d);
  float halo = exp(-pow(d / 0.026, 2.0)) * 0.34;
  float env = smoothstep(0.0, 0.20, p) * (1.0 - smoothstep(0.78, 1.0, p));

  vec3 baseCol = listeningRingColor(int(round(uParams.x)), uPrimaryColor.rgb);
  vec3 finalCol = mix(baseCol, vec3(1.0, 1.0, 1.0), clamp(core * 0.30, 0.0, 0.34));
  float alpha = clamp((core * 0.90 + halo * 0.42) * env * nearBoost * listenAlpha * edgeMask * (0.76 + 0.24 * intensity), 0.0, 0.94);
  fragColor = vec4(finalCol * alpha, alpha);
}
`;

interface ParsedClip {
  clipId: number;
  loop: boolean;
  frameCount: number;
  durationSec: number;
  floatOffset: number;
}

interface ParsedHbin {
  vertexCount: number;
  indexCount: number;
  boneCount: number;
  vertexBytes: Uint8Array;
  indexBytes: Uint8Array;
  parents: Int16Array;
  restTrans: Float32Array;
  invBindMats: Float32Array;
  clips: ParsedClip[];
  animFloats: Float32Array;
  frameFloatStride: number;
}

const hbinCache = new Map<string, Promise<ParsedHbin>>();

async function loadHbinCached(url: string): Promise<ParsedHbin> {
  const existing = hbinCache.get(url);
  if (existing) return existing;
  const promise = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`Failed to fetch ${url} (${r.status})`);
      return r.arrayBuffer();
    })
    .then(parseHbin);
  hbinCache.set(url, promise);
  return promise;
}

function parseHbin(buf: ArrayBuffer): ParsedHbin {
  const dv = new DataView(buf);
  const magic =
    String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== "HBIN") throw new Error("Invalid HBIN magic");

  const vertexCount = dv.getUint32(8, true);
  const indexCount = dv.getUint32(12, true);
  const boneCount = dv.getUint16(16, true);
  const clipCount = dv.getUint16(18, true);
  const meshOffset = dv.getUint32(24, true);
  const indexOffset = dv.getUint32(28, true);
  const skelOffset = dv.getUint32(32, true);
  const animOffset = dv.getUint32(36, true);

  const vertexBytes = new Uint8Array(buf, meshOffset, vertexCount * 36);
  const indexBytes = new Uint8Array(buf, indexOffset, indexCount * 2);

  let pos = skelOffset;
  const parents = new Int16Array(boneCount);
  for (let i = 0; i < boneCount; i++) {
    parents[i] = dv.getInt16(pos, true);
    pos += 2;
  }
  if (boneCount & 1) pos += 2;

  const restTrans = new Float32Array(boneCount * 3);
  for (let i = 0; i < boneCount * 3; i++) {
    restTrans[i] = dv.getFloat32(pos, true);
    pos += 4;
  }
  pos += boneCount * 4 * 4; // skip restRot

  const invBindMats = new Float32Array(boneCount * 16);
  for (let i = 0; i < boneCount * 16; i++) {
    invBindMats[i] = dv.getFloat32(pos, true);
    pos += 4;
  }

  pos = animOffset;
  const clips: ParsedClip[] = [];
  let totalFrames = 0;
  const dataOffsets: number[] = [];
  for (let c = 0; c < clipCount; c++) {
    const clipId = dv.getUint8(pos);
    const loop = dv.getUint8(pos + 1) !== 0;
    const frameCount = dv.getUint16(pos + 2, true);
    const durationSec = dv.getFloat32(pos + 4, true);
    const relOffset = dv.getUint32(pos + 8, true);
    pos += 12;
    clips.push({ clipId, loop, frameCount, durationSec, floatOffset: 0 });
    dataOffsets.push(animOffset + relOffset);
    totalFrames += frameCount;
  }

  const stride = 3 + boneCount * 4;
  const animFloats = new Float32Array(totalFrames * stride);
  let write = 0;
  const invScale = 1 / 32767;
  for (let c = 0; c < clipCount; c++) {
    clips[c].floatOffset = write;
    let p = dataOffsets[c];
    for (let f = 0; f < clips[c].frameCount; f++) {
      animFloats[write++] = dv.getFloat32(p, true);
      animFloats[write++] = dv.getFloat32(p + 4, true);
      animFloats[write++] = dv.getFloat32(p + 8, true);
      p += 12;
      for (let b = 0; b < boneCount; b++) {
        let qx = dv.getInt16(p, true) * invScale;
        let qy = dv.getInt16(p + 2, true) * invScale;
        let qz = dv.getInt16(p + 4, true) * invScale;
        let qw = dv.getInt16(p + 6, true) * invScale;
        p += 8;
        const len = Math.hypot(qx, qy, qz, qw) || 1;
        animFloats[write++] = qx / len;
        animFloats[write++] = qy / len;
        animFloats[write++] = qz / len;
        animFloats[write++] = qw / len;
      }
    }
  }

  return {
    vertexCount,
    indexCount,
    boneCount,
    vertexBytes,
    indexBytes,
    parents,
    restTrans,
    invBindMats,
    clips,
    animFloats,
    frameFloatStride: stride,
  };
}

function mat4Multiply(out: Float32Array, o: number, a: Float32Array, ao: number, b: Float32Array, bo: number) {
  for (let col = 0; col < 4; col++) {
    const b0 = b[bo + col * 4 + 0];
    const b1 = b[bo + col * 4 + 1];
    const b2 = b[bo + col * 4 + 2];
    const b3 = b[bo + col * 4 + 3];
    for (let row = 0; row < 4; row++) {
      out[o + col * 4 + row] =
        a[ao + row] * b0 + a[ao + 4 + row] * b1 + a[ao + 8 + row] * b2 + a[ao + 12 + row] * b3;
    }
  }
}

function mat4FromTR(
  out: Float32Array, o: number,
  tx: number, ty: number, tz: number,
  qx: number, qy: number, qz: number, qw: number
) {
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  out[o + 0] = 1 - (yy + zz); out[o + 1] = xy + wz;       out[o + 2] = xz - wy;       out[o + 3] = 0;
  out[o + 4] = xy - wz;       out[o + 5] = 1 - (xx + zz); out[o + 6] = yz + wx;       out[o + 7] = 0;
  out[o + 8] = xz + wy;       out[o + 9] = yz - wx;       out[o + 10] = 1 - (xx + yy); out[o + 11] = 0;
  out[o + 12] = tx;           out[o + 13] = ty;           out[o + 14] = tz;           out[o + 15] = 1;
}

function mat4PerspectiveGL(out: Float32Array, fovY: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fovY * 0.5);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
}

function mat4LookAt(out: Float32Array, ex: number, ey: number, ez: number, tx: number, ty: number, tz: number) {
  let fx = ex - tx, fy = ey - ty, fz = ez - tz;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  let rx = fz, ry = 0, rz = -fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
  out[0] = rx; out[1] = ux; out[2] = fx; out[3] = 0;
  out[4] = ry; out[5] = uy; out[6] = fy; out[7] = 0;
  out[8] = rz; out[9] = uz; out[10] = fz; out[11] = 0;
  out[12] = -(rx * ex + ry * ey + rz * ez);
  out[13] = -(ux * ex + uy * ey + uz * ez);
  out[14] = -(fx * ex + fy * ey + fz * ez);
  out[15] = 1;
}

function mat4FromYX(out: Float32Array, yaw: number, pitch: number) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  out[0] = cy;       out[1] = 0;   out[2] = -sy;      out[3] = 0;
  out[4] = sy * sx;  out[5] = cx;  out[6] = cy * sx;  out[7] = 0;
  out[8] = sy * cx;  out[9] = -sx; out[10] = cy * cx; out[11] = 0;
  out[12] = 0;       out[13] = 0;  out[14] = 0;       out[15] = 1;
}

function slerpInto(
  out: Float32Array, o: number,
  ax: number, ay: number, az: number, aw: number,
  bx: number, by: number, bz: number, bw: number,
  t: number
) {
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  if (dot < 0) { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let rx: number, ry: number, rz: number, rw: number;
  if (dot > 0.9995) {
    rx = ax + (bx - ax) * t; ry = ay + (by - ay) * t;
    rz = az + (bz - az) * t; rw = aw + (bw - aw) * t;
  } else {
    const th0 = Math.acos(Math.min(dot, 1));
    const th = th0 * t;
    const s = Math.sin(th) / Math.sin(th0);
    const s0 = Math.cos(th) - dot * s;
    rx = ax * s0 + bx * s; ry = ay * s0 + by * s;
    rz = az * s0 + bz * s; rw = aw * s0 + bw * s;
  }
  const il = 1 / (Math.hypot(rx, ry, rz, rw) || 1);
  out[o] = rx * il; out[o + 1] = ry * il; out[o + 2] = rz * il; out[o + 3] = rw * il;
}

export interface PreviewController {
  updateParams: (params: PreviewParams) => void;
  captureSnapshot: () => string | null;
  dispose: () => void;
}

export interface PreviewParams {
  stateIndex: number;
  materialIndex: number;
  colorRgb: [number, number, number];
  intensity: number;
  pointerX: number;
  pointerY: number;
  compact: boolean;
  loopOneShot: boolean;
}

export interface PreviewAssetUrls {
  clayMatcapUrl?: string;
  metalMatcapUrl?: string;
}

export async function mountHbinPreview(
  canvas: HTMLCanvasElement,
  hbinUrl: string,
  initial: PreviewParams,
  assetUrls?: PreviewAssetUrls
): Promise<PreviewController> {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw new Error("WebGL2 unavailable");

  const asset = await loadHbinCached(hbinUrl);

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
  }

  const ringVs = compile(gl.VERTEX_SHADER, RING_VERT_SRC);
  const ringFs = compile(gl.FRAGMENT_SHADER, RING_FRAG_SRC);
  const ringProg = gl.createProgram()!;
  gl.attachShader(ringProg, ringVs);
  gl.attachShader(ringProg, ringFs);
  gl.linkProgram(ringProg);
  if (!gl.getProgramParameter(ringProg, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(ringProg) || "Ring program link error");
  }
  const ringVao = gl.createVertexArray()!;
  const ruViewProj = gl.getUniformLocation(ringProg, "uViewProj");
  const ruModel = gl.getUniformLocation(ringProg, "uModel");
  const ruCameraTime = gl.getUniformLocation(ringProg, "uCameraTime");
  const ruParams = gl.getUniformLocation(ringProg, "uParams");
  const ruPrimaryColor = gl.getUniformLocation(ringProg, "uPrimaryColor");

  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);

  const vbo = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, asset.vertexBytes, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 36, 24);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 36, 28);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 36, 32);

  const ibo = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, asset.indexBytes, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const uViewProj = gl.getUniformLocation(prog, "uViewProj");
  const uModel = gl.getUniformLocation(prog, "uModel");
  const uSkinMats = gl.getUniformLocation(prog, "uSkinMats[0]");
  const uCameraTime = gl.getUniformLocation(prog, "uCameraTime");
  const uParams = gl.getUniformLocation(prog, "uParams");
  const uPointerPulse = gl.getUniformLocation(prog, "uPointerPulse");
  const uPrimaryColor = gl.getUniformLocation(prog, "uPrimaryColor");
  const uMatcap = gl.getUniformLocation(prog, "uMatcap");
  const uMetalMatcap = gl.getUniformLocation(prog, "uMetalMatcap");

  // Create WebGL2 Matcap texture with 1x1 warm cream fallback so zero black flash before PNG loads
  const matcapTex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, matcapTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([245, 226, 223, 255])
  );
  const matcapUrl =
    assetUrls?.clayMatcapUrl ?? hbinUrl.replace(/[^/]+$/, "matcap_clay.png");
  const mcImg = new Image();
  mcImg.crossOrigin = "anonymous";
  mcImg.onload = () => {
    if (disposed || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, matcapTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mcImg);
  };
  mcImg.src = matcapUrl;

  // Create Weathered Metal Matcap texture with 1x1 neutral silver fallback
  const metalMatcapTex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, metalMatcapTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([150, 152, 156, 255])
  );
  const metalMatcapUrl =
    assetUrls?.metalMatcapUrl ?? hbinUrl.replace(/[^/]+$/, "matcap_metal.png");
  const metalImg = new Image();
  metalImg.crossOrigin = "anonymous";
  metalImg.onload = () => {
    if (disposed || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, metalMatcapTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, metalImg);
  };
  metalImg.src = metalMatcapUrl;

  const bc = asset.boneCount;
  const curRoot = new Float32Array(3);
  const fromRoot = new Float32Array(3);
  const blendedRoot = new Float32Array(3);
  const curQuats = new Float32Array(bc * 4);
  const fromQuats = new Float32Array(bc * 4);
  const blended = new Float32Array(bc * 4);
  const localMats = new Float32Array(bc * 16);
  const worldMats = new Float32Array(bc * 16);
  const skinMats = new Float32Array(24 * 16);
  for (let i = 0; i < 24; i++) {
    skinMats[i * 16] = skinMats[i * 16 + 5] = skinMats[i * 16 + 10] = skinMats[i * 16 + 15] = 1;
  }

  const proj = new Float32Array(16);
  const view = new Float32Array(16);
  const viewProj = new Float32Array(16);
  const model = new Float32Array(16);

  let params = { ...initial };
  let curClip = Math.min(initial.stateIndex, asset.clips.length - 1);
  let curTime = 0;
  let hasPose = false;
  let isFading = false;
  let fadeElapsed = 0;
  let fadeDur = 0.48;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let smoothInt = initial.intensity;
  let pulse = 0;
  let listeningAlpha = initial.stateIndex === 1 ? 1.0 : 0.0;
  let elapsed = 0;
  let disposed = false;
  let rafId = 0;
  let lastTs = performance.now();

  const sample = (clipIdx: number, tSec: number, outR: Float32Array, outQ: Float32Array) => {
    const c = asset.clips[clipIdx];
    const dur = Math.max(c.durationSec, 0.001);
    const tNorm = c.loop ? (((tSec % dur) + dur) % dur) / dur : Math.min(Math.max(tSec / dur, 0), 1);
    const fPos = tNorm * (c.loop ? c.frameCount : c.frameCount - 1);
    let f0 = Math.floor(fPos);
    let frac = fPos - f0;
    let f1: number;
    if (c.loop) {
      f0 = f0 % c.frameCount;
      f1 = (f0 + 1) % c.frameCount;
    } else if (f0 >= c.frameCount - 1) {
      f0 = f1 = c.frameCount - 1;
      frac = 0;
    } else {
      f1 = f0 + 1;
    }
    const o0 = c.floatOffset + f0 * asset.frameFloatStride;
    const o1 = c.floatOffset + f1 * asset.frameFloatStride;
    const src = asset.animFloats;
    outR[0] = src[o0] + (src[o1] - src[o0]) * frac;
    outR[1] = src[o0 + 1] + (src[o1 + 1] - src[o0 + 1]) * frac;
    outR[2] = src[o0 + 2] + (src[o1 + 2] - src[o0 + 2]) * frac;
    for (let b = 0; b < bc; b++) {
      const q0 = o0 + 3 + b * 4;
      const q1 = o1 + 3 + b * 4;
      slerpInto(outQ, b * 4, src[q0], src[q0 + 1], src[q0 + 2], src[q0 + 3], src[q1], src[q1 + 1], src[q1 + 2], src[q1 + 3], frac);
    }
  };

  const renderFrame = (now: number) => {
    if (disposed) return;
    const dt = Math.min(Math.max((now - lastTs) * 0.001, 0), 0.08);
    lastTs = now;
    elapsed += dt;

    const damp = 1 - Math.exp(-dt * 10);
    smoothPtrX += (params.pointerX - smoothPtrX) * damp;
    smoothPtrY += (params.pointerY - smoothPtrY) * damp;
    smoothInt += (params.intensity - smoothInt) * damp;
    pulse = Math.max(0, pulse - dt * 1.4);
    const targetListen = curClip === 1 ? 1 : 0;
    listeningAlpha += (targetListen - listeningAlpha) * (1 - Math.exp(-dt * 7.5));

    const speed = curClip === 5 ? 0.75 + smoothInt * 0.7 : curClip === 9 ? 0.75 + smoothInt * 0.42 : 1.0;
    curTime += dt * speed;
    const meta = asset.clips[curClip];
    if (!meta.loop && !params.loopOneShot && curTime >= meta.durationSec && curClip !== 0) {
      if (hasPose) {
        fromRoot.set(blendedRoot);
        fromQuats.set(blended);
        isFading = true;
      }
      curClip = 0; curTime = 0; fadeElapsed = 0; fadeDur = 0.55;
    }

    let alpha = 1;
    if (isFading) {
      fadeElapsed += dt;
      const u = Math.min(fadeElapsed / fadeDur, 1);
      // C2 Quintic Smootherstep: silky gentle departure AND cushioned arrival
      alpha = u * u * u * (u * (u * 6 - 15) + 10);
      if (u >= 1) { isFading = false; alpha = 1; }
    }

    sample(curClip, curTime, curRoot, curQuats);
    let rx = curRoot[0], ry = curRoot[1], rz = curRoot[2];
    if (isFading) {
      rx = fromRoot[0] + (rx - fromRoot[0]) * alpha;
      ry = fromRoot[1] + (ry - fromRoot[1]) * alpha;
      rz = fromRoot[2] + (rz - fromRoot[2]) * alpha;
      for (let b = 0; b < bc; b++) {
        const o = b * 4;
        slerpInto(blended, o, fromQuats[o], fromQuats[o + 1], fromQuats[o + 2], fromQuats[o + 3], curQuats[o], curQuats[o + 1], curQuats[o + 2], curQuats[o + 3], alpha);
      }
    } else {
      blended.set(curQuats);
    }
    blendedRoot[0] = rx;
    blendedRoot[1] = ry;
    blendedRoot[2] = rz;
    hasPose = true;

    for (let b = 0; b < bc; b++) {
      const tx = b === 0 ? rx : asset.restTrans[b * 3];
      const ty = b === 0 ? ry : asset.restTrans[b * 3 + 1];
      const tz = b === 0 ? rz : asset.restTrans[b * 3 + 2];
      const o = b * 4;
      mat4FromTR(localMats, b * 16, tx, ty, tz, blended[o], blended[o + 1], blended[o + 2], blended[o + 3]);
      const p = asset.parents[b];
      if (p < 0) {
        for (let k = 0; k < 16; k++) worldMats[b * 16 + k] = localMats[b * 16 + k];
      } else {
        mat4Multiply(worldMats, b * 16, worldMats, p * 16, localMats, b * 16);
      }
      mat4Multiply(skinMats, b * 16, worldMats, b * 16, asset.invBindMats, b * 16);
    }

    const w = canvas.width || 256;
    const h = canvas.height || 256;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const camDist = params.compact ? 3.25 : 3.58;
    mat4PerspectiveGL(proj, 0.54, w / Math.max(h, 1), 0.1, 20);
    mat4LookAt(view, 0.04, 0.02, camDist, 0.03, -0.02, 0);
    mat4Multiply(viewProj, 0, proj, 0, view, 0);
    mat4FromYX(model, -0.17 + smoothPtrX * 0.28, -0.04 - smoothPtrY * 0.18);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    gl.useProgram(prog);
    gl.uniformMatrix4fv(uViewProj, false, viewProj);
    gl.uniformMatrix4fv(uModel, false, model);
    gl.uniformMatrix4fv(uSkinMats, false, skinMats);
    gl.uniform4f(uCameraTime, 0.05, 0.06, camDist, elapsed);
    gl.uniform4f(uParams, params.materialIndex, curClip, smoothInt, params.compact ? 1 : 0);
    const phase = (curTime % Math.max(meta.durationSec, 0.001)) / Math.max(meta.durationSec, 0.001);
    gl.uniform4f(uPointerPulse, smoothPtrX, smoothPtrY, phase, pulse);
    gl.uniform4f(uPrimaryColor, params.colorRgb[0], params.colorRgb[1], params.colorRgb[2], listeningAlpha);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, matcapTex);
    gl.uniform1i(uMatcap, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, metalMatcapTex);
    gl.uniform1i(uMetalMatcap, 1);

    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, asset.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);

    // Draw standalone 3D floating concentric listening rings IN FRONT OF the hand, centered on 虎口
    if (listeningAlpha > 0.004) {
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(ringProg);
      gl.uniformMatrix4fv(ruViewProj, false, viewProj);
      gl.uniformMatrix4fv(ruModel, false, model);
      gl.uniform4f(ruCameraTime, 0.04, 0.02, camDist, elapsed);
      gl.uniform4f(ruParams, params.materialIndex, curClip, smoothInt, params.compact ? 1 : 0);
      gl.uniform4f(ruPrimaryColor, params.colorRgb[0], params.colorRgb[1], params.colorRgb[2], listeningAlpha);
      gl.bindVertexArray(ringVao);
      gl.drawArrays(gl.TRIANGLES, 0, 18);
      gl.bindVertexArray(null);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  rafId = requestAnimationFrame(renderFrame);

  return {
    updateParams(next: PreviewParams) {
      const nextClip = Math.min(Math.max(next.stateIndex, 0), asset.clips.length - 1);
      if (nextClip !== curClip) {
        if (hasPose) {
          fromRoot.set(blendedRoot);
          fromQuats.set(blended);
          isFading = true;
        }
        curClip = nextClip;
        curTime = 0;
        fadeElapsed = 0;
        fadeDur = nextClip === 6 || nextClip === 8 ? 0.34 : 0.48;
        if (nextClip === 7 || nextClip === 8) pulse = 1;
      }
      params = { ...next };
    },
    captureSnapshot() {
      try {
        return canvas.toDataURL("image/png");
      } catch {
        return null;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (!gl.isContextLost()) {
        gl.deleteTexture(matcapTex);
        gl.deleteTexture(metalMatcapTex);
        gl.deleteBuffer(vbo);
        gl.deleteBuffer(ibo);
        gl.deleteVertexArray(vao);
        gl.deleteVertexArray(ringVao);
        gl.deleteProgram(prog);
        gl.deleteProgram(ringProg);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteShader(ringVs);
        gl.deleteShader(ringFs);
      }
    },
  };
}
