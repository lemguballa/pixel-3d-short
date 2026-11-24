// Entry: "Nobody" (Odysseus and the Cyclops; pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { NobodyShort, NOBODY_FRAMES } from "../../videos/nobody/Nobody";

const Root: React.FC = () => <Composition id="NobodyShort" component={NobodyShort} durationInFrames={NOBODY_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
