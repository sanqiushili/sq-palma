// Offline AnimaScript unit tests for SQ-Palma (run via: rive rive-project --test)
import { Expect, Tests } from "rive/test";
import { mat4FromTR, mat4Identity, mat4Multiply, quatSlerpInto } from "./math3d";

export class PalmaMathTests extends Tests {
    override run(): void {
        group("math3d", () => {
            test("identity multiply preserves matrix", (expect: Expect) => {
                let id = new Float32Array(16);
                let tr = new Float32Array(16);
                let out = new Float32Array(16);
                mat4Identity(id, 0);
                mat4FromTR(tr, 0, 1.5, -2.0, 3.25, 0.0, 0.0, 0.0, 1.0);
                mat4Multiply(out, 0, id, 0, tr, 0);
                expect.that(<f64>out[12]).is(1.5);
                expect.that(<f64>out[13]).is(-2.0);
                expect.that(<f64>out[14]).is(3.25);
                expect.that(<f64>out[15]).is(1.0);
            });

            test("quatSlerpInto shortest-arc midpoint is normalized", (expect: Expect) => {
                let q = new Float32Array(4);
                // Slerp 0 deg to 90 deg around X -> midpoint is 45 deg
                let half90: f32 = Mathf.sin(Mathf.PI * 0.25);
                quatSlerpInto(q, 0, 0.0, 0.0, 0.0, 1.0, half90, 0.0, 0.0, half90, 0.5);
                let len = <f64>Mathf.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
                expect.that(len).greaterThan(0.999);
                expect.that(len).lessThan(1.001);
                // sin(22.5 deg) ~= 0.38268
                expect.that(<f64>q[0]).greaterThan(0.38);
                expect.that(<f64>q[0]).lessThan(0.39);
            });

            test("quatSlerpInto handles antipodal double-cover", (expect: Expect) => {
                let q = new Float32Array(4);
                // (0,0,0,1) and (0,0,0,-1) represent the exact same rotation
                quatSlerpInto(q, 0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, -1.0, 0.5);
                expect.that(<f64>Mathf.abs(q[3])).greaterThan(0.999);
            });
        });
    }
}
