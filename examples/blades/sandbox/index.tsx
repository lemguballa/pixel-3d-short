// Entry: "Masamune vs. Muramasa" (the stream test, a legend; pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { BladesShort, BLADES_FRAMES } from "../../videos/blades/Blades";

const Root: React.FC = () => <Composition id="BladesShort" component={BladesShort} durationInFrames={BLADES_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
