import { buildBrainMesh } from './brainMesh';

self.onmessage = (e: MessageEvent<{ resolution: number; c: [number, number, number]; s: number }>) => {
  const { resolution, c, s } = e.data;
  const mesh = buildBrainMesh(resolution, c, s);
  (self as unknown as Worker).postMessage(mesh, [mesh.position.buffer, mesh.normal.buffer, mesh.index.buffer]);
};
