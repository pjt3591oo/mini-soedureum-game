// 공기의 재질(05의 13.7절): 낮은 안개, 떠다니는 재, 달빛 줄기
import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  OneFactor,
  type ShaderMaterial,
  Uniform,
} from 'three'
import type { SharedUniforms } from '../frame/uniforms.ts'
import airFragment from '../shaders/air.frag?raw'
import airVertex from '../shaders/air.vert?raw'
import mistFragment from '../shaders/mist.frag?raw'
import mistVertex from '../shaders/mist.vert?raw'
import shaftFragment from '../shaders/shaft.frag?raw'
import shaftVertex from '../shaders/shaft.vert?raw'
import streetShaftFragment from '../shaders/streetShaft.frag?raw'
import streetShaftVertex from '../shaders/streetShaft.vert?raw'
import { PREMULTIPLIED } from './character.ts'
import { color } from './marker.ts'
import { MEDIUM_BODY } from './palette.ts'
import { createShaderMaterial, joinChunks } from './shaderSource.ts'

const chunks = ['common', 'lighting', 'fog', 'shapes', 'smoke'] as const

export const createMistMaterial = (shared: SharedUniforms): ShaderMaterial =>
  createShaderMaterial(
    shared,
    { uMist: color([0.34, 0.37, 0.4]) },
    joinChunks(['common', 'lighting'], mistVertex),
    joinChunks([...chunks, 'grain', 'contour'], mistFragment),
    PREMULTIPLIED,
  )

export const createAirMaterial = (shared: SharedUniforms): ShaderMaterial =>
  createShaderMaterial(
    shared,
    { uTint: color(MEDIUM_BODY.ash.color), uSize: new Uniform(0.062) },
    joinChunks(chunks, airVertex),
    airFragment,
    PREMULTIPLIED,
  )

const ADDED = {
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
} as const

export const createShaftMaterial = (shared: SharedUniforms, gain: number): ShaderMaterial =>
  createShaderMaterial(
    shared,
    { uGain: new Uniform(gain) },
    joinChunks(['common'], shaftVertex),
    joinChunks([...chunks, 'grain'], shaftFragment),
    ADDED,
  )

/** 가라앉은 거리의 천장 틈으로 드는 빛줄기(build/streetFloor.ts의 buildStreetShafts) */
export const createStreetShaftMaterial = (shared: SharedUniforms, gain: number): ShaderMaterial =>
  createShaderMaterial(
    shared,
    { uGain: new Uniform(gain) },
    joinChunks(['common'], streetShaftVertex),
    joinChunks([...chunks, 'grain'], streetShaftFragment),
    ADDED,
  )
