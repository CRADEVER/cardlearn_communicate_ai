import * as THREE from 'three';
import type { SessionState } from '@/types/workspace';

export type AvatarAnimState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'paused';

export interface AvatarInspectionResult {
  clipNames: string[];
  boneNames: string[];
  morphTargetKeys: string[];
  hasBlinkMorphs: boolean;
  hasMouthMorphs: boolean;
}

export interface ProceduralRigHandles {
  root: THREE.Object3D;
  torso?: THREE.Object3D;
  head?: THREE.Object3D;
  mouth?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftEyelid?: THREE.Object3D;
  rightEyelid?: THREE.Object3D;
}

interface MorphBinding {
  influences: number[];
  index: number;
}

const CROSS_FADE_SECONDS = 0.25;
const BLINK_DURATION_SECONDS = 0.12;

export function mapSessionStateToAvatarState(
  sessionState: SessionState
): AvatarAnimState {
  switch (sessionState) {
    case 'LISTENING':
      return 'listening';
    case 'A2_ANALYZING':
      return 'thinking';
    case 'A1_SPEAKING':
      return 'speaking';
    case 'PAUSED_BY_A3':
    case 'A3_EXPLAINING':
      return 'paused';
    case 'IDLE':
    case 'RESUMING':
    default:
      return 'idle';
  }
}

const STATE_CLIP_KEYWORDS: Record<AvatarAnimState, RegExp> = {
  idle: /idle|breath|stand/i,
  listening: /listen|nod|attentive/i,
  thinking: /think|analyz|wait|ponder/i,
  speaking: /speak|talk|explain|gesture/i,
  paused: /pause|wait|step|idle/i,
};

export class AvatarAnimationController {
  private root: THREE.Object3D;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentAction: THREE.AnimationAction | null = null;
  private currentState: AvatarAnimState = 'idle';

  private headBone: THREE.Object3D | null = null;
  private spineBone: THREE.Object3D | null = null;
  private baseHeadRot = new THREE.Euler();
  private baseSpineRot = new THREE.Euler();
  private baseRootPos = new THREE.Vector3();

  private blinkBindings: MorphBinding[] = [];
  private mouthBindings: MorphBinding[] = [];
  private procedural: ProceduralRigHandles | null = null;

  private elapsed = 0;
  private nextBlinkAt = 3.8;
  private blinkTimer = -1;
  private pointerTarget = { x: 0, y: 0 };

  public readonly inspection: AvatarInspectionResult;

  constructor(
    root: THREE.Object3D,
    clips: THREE.AnimationClip[] = [],
    preferredClipMap?: Partial<Record<AvatarAnimState, string>>,
    proceduralHandles?: ProceduralRigHandles
  ) {
    this.root = root;
    this.baseRootPos.copy(root.position);
    this.procedural = proceduralHandles ?? null;
    this.preferredClipMap = preferredClipMap;

    const boneNames: string[] = [];
    const morphKeys = new Set<string>();

    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        boneNames.push(obj.name);
        const lower = obj.name.toLowerCase();
        if (!this.headBone && /head/.test(lower)) {
          this.headBone = obj;
          this.baseHeadRot.copy(obj.rotation);
        } else if (!this.spineBone && /(spine|chest|upperchest)/.test(lower)) {
          this.spineBone = obj;
          this.baseSpineRot.copy(obj.rotation);
        }
      }

      const mesh = obj as THREE.Mesh;
      if (
        mesh.isMesh &&
        mesh.morphTargetDictionary &&
        mesh.morphTargetInfluences
      ) {
        for (const [key, idx] of Object.entries(mesh.morphTargetDictionary)) {
          morphKeys.add(key);
          if (/blink|eye.*close|eyelid/i.test(key)) {
            this.blinkBindings.push({
              influences: mesh.morphTargetInfluences,
              index: idx,
            });
          } else if (
            /mouth|jaw|viseme|aa|oh|talk|speak|open/i.test(key)
          ) {
            this.mouthBindings.push({
              influences: mesh.morphTargetInfluences,
              index: idx,
            });
          }
        }
      }
    });

    const clipNames = clips.map((c) => c.name);
    if (clips.length > 0) {
      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of clips) {
        this.actions.set(clip.name, this.mixer.clipAction(clip));
      }
    }

    this.inspection = {
      clipNames,
      boneNames,
      morphTargetKeys: Array.from(morphKeys),
      hasBlinkMorphs: this.blinkBindings.length > 0,
      hasMouthMorphs: this.mouthBindings.length > 0,
    };

    console.info('[AvatarAnimationController] Inspected asset:', {
      clips: this.inspection.clipNames,
      boneCount: this.inspection.boneNames.length,
      bones: this.inspection.boneNames.slice(0, 16),
      morphTargets: this.inspection.morphTargetKeys,
    });

    this.setState('idle');
  }

  private preferredClipMap?: Partial<Record<AvatarAnimState, string>>;

  public setPointerTarget(x: number, y: number): void {
    this.pointerTarget.x = THREE.MathUtils.clamp(x, -1, 1);
    this.pointerTarget.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setState(nextState: AvatarAnimState): void {
    if (this.currentState === nextState && this.currentAction) return;
    this.currentState = nextState;

    // Reset mouth morphs cleanly whenever leaving speaking
    if (nextState !== 'speaking') {
      this.setMorphGroup(this.mouthBindings, 0);
      if (this.procedural?.mouth) {
        this.procedural.mouth.scale.set(1, 0.32, 1);
      }
    }

    const nextAction = this.resolveActionForState(nextState);
    if (!nextAction) return;

    if (this.currentAction && this.currentAction !== nextAction) {
      nextAction.reset().play();
      this.currentAction.crossFadeTo(nextAction, CROSS_FADE_SECONDS, true);
    } else if (!this.currentAction) {
      nextAction.reset().play();
    }
    this.currentAction = nextAction;
  }

  private resolveActionForState(
    state: AvatarAnimState
  ): THREE.AnimationAction | null {
    if (this.actions.size === 0) return null;

    const preferredName = this.preferredClipMap?.[state];
    if (preferredName && this.actions.has(preferredName)) {
      return this.actions.get(preferredName) ?? null;
    }

    const regex = STATE_CLIP_KEYWORDS[state];
    for (const [name, action] of Array.from(this.actions.entries())) {
      if (regex.test(name)) return action;
    }

    // Fallback to first available clip
    return this.actions.values().next().value ?? null;
  }

  private setMorphGroup(bindings: MorphBinding[], value: number): void {
    for (const b of bindings) {
      b.influences[b.index] = value;
    }
  }

  public update(delta: number): void {
    const dt = Math.min(delta, 0.05);
    this.elapsed += dt;

    if (this.mixer) {
      this.mixer.update(dt);
    }

    // 1. Periodic natural blinking (~3.5-5.5s, 120ms close/open)
    if (this.blinkTimer < 0 && this.elapsed >= this.nextBlinkAt) {
      this.blinkTimer = 0;
    }

    let blinkValue = 0;
    if (this.blinkTimer >= 0) {
      this.blinkTimer += dt;
      const half = BLINK_DURATION_SECONDS / 2;
      if (this.blinkTimer <= half) {
        blinkValue = this.blinkTimer / half;
      } else if (this.blinkTimer <= BLINK_DURATION_SECONDS) {
        blinkValue = 1 - (this.blinkTimer - half) / half;
      } else {
        this.blinkTimer = -1;
        this.nextBlinkAt = this.elapsed + 3.5 + Math.random() * 2.0;
        blinkValue = 0;
      }
    }

    if (this.blinkBindings.length > 0) {
      this.setMorphGroup(this.blinkBindings, blinkValue);
    }
    if (this.procedural?.leftEyelid && this.procedural?.rightEyelid) {
      const lidScaleY = 0.08 + blinkValue * 0.92;
      this.procedural.leftEyelid.scale.y = lidScaleY;
      this.procedural.rightEyelid.scale.y = lidScaleY;
    }

    // 2. Speaking lip-sync (morph targets or procedural mouth) — ONLY when AI speaks
    if (this.currentState === 'speaking') {
      const cadence =
        0.46 +
        0.32 * Math.sin(this.elapsed * 15.5) +
        0.18 * Math.sin(this.elapsed * 24.0);
      const mouthOpen = THREE.MathUtils.clamp(cadence, 0.08, 0.92);
      if (this.mouthBindings.length > 0) {
        this.setMorphGroup(this.mouthBindings, mouthOpen);
      }
      if (this.procedural?.mouth) {
        this.procedural.mouth.scale.set(
          1 + mouthOpen * 0.18,
          0.32 + mouthOpen * 1.45,
          1
        );
      }
    } else if (this.procedural?.mouth) {
      this.procedural.mouth.scale.x = THREE.MathUtils.lerp(
        this.procedural.mouth.scale.x,
        1,
        dt * 10
      );
      this.procedural.mouth.scale.y = THREE.MathUtils.lerp(
        this.procedural.mouth.scale.y,
        0.32,
        dt * 10
      );
    }

    // 3. Subtle procedural breathing, head-tracking, arm gestures, and state posture
    const targetZ = this.currentState === 'paused' ? -0.45 : 0;
    this.root.position.z = THREE.MathUtils.lerp(
      this.root.position.z,
      this.baseRootPos.z + targetZ,
      dt * 4.5
    );

    const breatheY =
      this.currentState === 'speaking'
        ? Math.sin(this.elapsed * 3.2) * 0.022
        : Math.sin(this.elapsed * 1.9) * 0.012;
    this.root.position.y = this.baseRootPos.y + breatheY;

    const headTarget = this.procedural?.head ?? this.headBone;
    if (headTarget) {
      let pitch = this.pointerTarget.y * -0.06;
      let yaw = this.pointerTarget.x * 0.12;
      let roll = 0;

      if (this.currentState === 'listening') {
        pitch += 0.03;
        roll = 0.055;
      } else if (this.currentState === 'thinking') {
        pitch += -0.05;
        yaw += Math.sin(this.elapsed * 1.4) * 0.07;
        roll = -0.06;
      } else if (this.currentState === 'speaking') {
        pitch += Math.sin(this.elapsed * 7.2) * 0.065;
        yaw += Math.sin(this.elapsed * 3.4) * 0.085;
        roll += Math.sin(this.elapsed * 2.4) * 0.035;
      } else if (this.currentState === 'paused') {
        pitch += 0.05;
        yaw *= 0.3;
      }

      const baseX = this.procedural?.head ? 0 : this.baseHeadRot.x;
      const baseY = this.procedural?.head ? 0 : this.baseHeadRot.y;
      const baseZ = this.procedural?.head ? 0 : this.baseHeadRot.z;

      headTarget.rotation.x = THREE.MathUtils.lerp(
        headTarget.rotation.x,
        baseX + pitch,
        dt * 7
      );
      headTarget.rotation.y = THREE.MathUtils.lerp(
        headTarget.rotation.y,
        baseY + yaw,
        dt * 7
      );
      headTarget.rotation.z = THREE.MathUtils.lerp(
        headTarget.rotation.z,
        baseZ + roll,
        dt * 7
      );
    }

    if (this.procedural?.torso) {
      const torsoLean =
        this.currentState === 'speaking'
          ? Math.sin(this.elapsed * 2.8) * 0.035
          : this.currentState === 'listening'
            ? 0.025
            : 0;
      const torsoYaw =
        this.currentState === 'speaking'
          ? Math.sin(this.elapsed * 2.1) * 0.045
          : 0;
      this.procedural.torso.rotation.x = THREE.MathUtils.lerp(
        this.procedural.torso.rotation.x,
        torsoLean,
        dt * 5
      );
      this.procedural.torso.rotation.y = THREE.MathUtils.lerp(
        this.procedural.torso.rotation.y,
        torsoYaw,
        dt * 5
      );
    }

    if (this.procedural?.leftArm && this.procedural?.rightArm) {
      const targetLeftX =
        this.currentState === 'speaking'
          ? -0.22 + Math.sin(this.elapsed * 4.5) * 0.14
          : 0;
      const targetRightX =
        this.currentState === 'speaking'
          ? -0.26 + Math.cos(this.elapsed * 4.2) * 0.16
          : 0;
      const targetLeftZ =
        this.currentState === 'speaking'
          ? 0.24 + Math.sin(this.elapsed * 3.1) * 0.06
          : 0.14;
      const targetRightZ =
        this.currentState === 'speaking'
          ? -0.24 - Math.cos(this.elapsed * 3.1) * 0.06
          : -0.14;

      this.procedural.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.procedural.leftArm.rotation.x,
        targetLeftX,
        dt * 6
      );
      this.procedural.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.procedural.leftArm.rotation.z,
        targetLeftZ,
        dt * 6
      );
      this.procedural.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.procedural.rightArm.rotation.x,
        targetRightX,
        dt * 6
      );
      this.procedural.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.procedural.rightArm.rotation.z,
        targetRightZ,
        dt * 6
      );
    }

    if (this.spineBone) {
      const spineSway =
        this.currentState === 'speaking'
          ? Math.sin(this.elapsed * 3.2) * 0.032
          : Math.sin(this.elapsed * 1.4) * 0.015;
      this.spineBone.rotation.x = THREE.MathUtils.lerp(
        this.spineBone.rotation.x,
        this.baseSpineRot.x + spineSway,
        dt * 4
      );
    }
  }

  public dispose(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.root);
    }
    this.actions.clear();
    this.currentAction = null;
  }
}
