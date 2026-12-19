import { Environment, Lightformer } from '@react-three/drei';

const HIGH_BAY_X = [-14, 0, 14] as const;
const HIGH_BAY_Z = [-16, 0, 16] as const;

export function WarehouseLighting() {
  return (
    <>
      {/* Balanced direct industrial warehouse illumination */}
      <hemisphereLight args={['#E0F2FE', '#1E293B', 0.65]} />
      <directionalLight
        position={[18, 30, 16]}
        intensity={1.45}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={95}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />

      {/* 100% local procedural IBL baked in 1 frame with zero external HDR/CDN fetches */}
      <Environment resolution={256} frames={1}>
        {/* Overhead rows of warm-white / neutral High-Bay LED strip fixtures */}
        {HIGH_BAY_X.map((x) =>
          HIGH_BAY_Z.map((z) => (
            <Lightformer
              key={`highbay-strip-${x}-${z}`}
              form="rect"
              color="#FFFBEB"
              intensity={2.4}
              position={[x, 8.5, z]}
              rotation={[Math.PI / 2, 0, 0]}
              rotation-x={Math.PI / 2}
              scale={[3.4, 9.5, 1]}
              target={false}
            />
          ))
        )}

        {/* High-Bay circular halo accent fixtures */}
        <Lightformer
          form="ring"
          color="#F8FAFC"
          intensity={2.0}
          position={[-7, 8.5, -8]}
          rotation={[Math.PI / 2, 0, 0]}
          rotation-x={Math.PI / 2}
          scale={4.2}
          target={false}
        />
        <Lightformer
          form="ring"
          color="#F8FAFC"
          intensity={2.0}
          position={[7, 8.5, 8]}
          rotation={[Math.PI / 2, 0, 0]}
          rotation-x={Math.PI / 2}
          scale={4.2}
          target={false}
        />

        {/* North loading dock daylight-blue doorway fill */}
        <Lightformer
          form="rect"
          color="#BAE6FD"
          intensity={2.2}
          position={[0, 3.6, -26]}
          rotation={[0, 0, 0]}
          scale={[18, 7, 1]}
          target={[0, 2, 0]}
        />

        {/* East cold-storage chamber icy cyan fill */}
        <Lightformer
          form="rect"
          color="#7DD3FC"
          intensity={1.2}
          position={[26, 3.4, 4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[14, 6, 1]}
          target={false}
        />
        <Lightformer
          form="ring"
          color="#7DD3FC"
          intensity={1.2}
          position={[26, 4.6, -6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={4.5}
          target={false}
        />

        {/* Soft slate epoxy floor bounce */}
        <Lightformer
          form="rect"
          color="#334155"
          intensity={0.65}
          position={[0, -4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[64, 60, 1]}
          target={false}
        />
      </Environment>
    </>
  );
}
