// Entry: "The Battle of the Golden Spurs" (1302, pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { SpursShort, SPURS_FRAMES } from "../../videos/spurs/Spurs";

const Root: React.FC = () => <Composition id="SpursShort" component={SpursShort} durationInFrames={SPURS_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
