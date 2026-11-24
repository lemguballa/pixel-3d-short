// Entry: "Daedalus and Icarus" (a myth, the physics, and 1988; pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { IcarusShort, ICARUS_FRAMES } from "../../videos/icarus/Icarus";

const Root: React.FC = () => <Composition id="IcarusShort" component={IcarusShort} durationInFrames={ICARUS_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
