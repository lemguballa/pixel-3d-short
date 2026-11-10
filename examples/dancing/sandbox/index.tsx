// Entry: "The Dancing Plague of 1518" (pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { DancingShort, DANCING_FRAMES } from "../../videos/dancing/Dancing";

const Root: React.FC = () => <Composition id="DancingShort" component={DancingShort} durationInFrames={DANCING_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
