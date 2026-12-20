export type ErrorCode = 'input' | 'runtime' | 'timeout'

export declare class EngineError extends Error {
  readonly code: ErrorCode
  constructor(message: string, code: ErrorCode, options?: ErrorOptions)
}

export interface BuildOptions {
  signal?: AbortSignal
  programs?: Record<string, string>
  seed?: number
  scene?: string
  sceneHash?: string
  all?: boolean
}

export interface MeshPart {
  name: string
  custom?: boolean
  fuel?: number
  position: Float32Array
  normal: Float32Array
  index: Uint32Array
  uv?: Float32Array
  tangent?: Float32Array
  color?: Float32Array
  edges?: Uint32Array
  faceMaterials?: Uint8Array
  attributes?: Record<string, { size: number, array: Float32Array }>
}

export interface BuildResult {
  parts: MeshPart[]
  graph: object | null
}

export declare const workerURL: string
export declare function buildForms(source: string, options?: BuildOptions & { all?: false }): Promise<MeshPart[]>
export declare function buildForms(source: string, options: BuildOptions & { all: true }): Promise<BuildResult>
export declare function buildForms(source: string, options: BuildOptions): Promise<MeshPart[] | BuildResult>

export type Vec3<N = number> = readonly [N, N, N]
export type Profile<N = number> = readonly (readonly [N, N])[]
export type Path<N = number> =
  | readonly Vec3<N>[]
  | { type: 'bezier', points: readonly Vec3<N>[], segments?: N }
  | { type: 'nurbs', points: readonly Vec3<N>[], segments?: N, degree?: N }

export interface Transform<N = number> {
  scale?: Vec3<N>
  rotate?: Vec3<N>
  move?: Vec3<N>
}

export type Solid<N = number> = Transform<N> & {
  color?: Vec3<N>
  uv?: boolean
  tangents?: boolean
} & ({ smooth?: N, flat?: false } | { flat: true, smooth?: never }) & (
  | { type: 'box', size: Vec3<N>, bevel?: N, bevelSegments?: N }
  | { type: 'cylinder', radius: N, height: N, segments?: N }
  | { type: 'cone', radius: N, topRadius?: N, height: N, segments?: N }
  | { type: 'sphere', radius: N, segments?: N, rings?: N }
  | { type: 'torus', radius: N, tubeRadius: N, segments?: N, rings?: N }
  | { type: 'arch' }
  | { type: 'rock', radius: N }
  | { type: 'extrude', profile: Profile<N>, from: N, to: N }
  | { type: 'revolve', profile: Profile<N>, segments?: N }
  | { type: 'loft', sections: readonly { y: N, profile: Profile<N> }[], exact?: boolean }
  | { type: 'sheet', grid: readonly (readonly Vec3<N>[])[], thickness: N, wrap?: boolean }
  | { type: 'tube', path: Path<N>, radius: N, segments?: N }
  | { type: 'sweep', path: Path<N>, profile: Profile<N>, twist?: N, endScale?: N }
)

export interface MeshProgram {
  type: 'mesh'
  code: string
}

export interface Component {
  params?: Record<string, number>
  part: Solid<number | `$${string}`> | MeshProgram
}

export interface ComponentUse extends Transform {
  use: string
  args?: Record<string, number>
}

export interface GeometryDocument {
  version: 2
  seed?: number
  components?: Record<string, Component>
  parts: Record<string, Solid | MeshProgram | ComponentUse>
}

export interface BuildStats {
  built: string[]
  reused: string[]
  triangles: number
  bytes: number
  fuel: number
}

export interface GeometryResult extends BuildResult {
  stats: BuildStats
}

export interface Session {
  build(document: GeometryDocument, options?: { signal?: AbortSignal }): Promise<GeometryResult>
  buildForms(source: string, options?: Omit<BuildOptions, 'all'>): Promise<GeometryResult>
  dispose(): void
}

export declare function build(document: GeometryDocument, options?: { signal?: AbortSignal }): Promise<GeometryResult>
export declare function createSession(): Session
