// Entry: "The Man Who Survived Both Atomic Bombs" (pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { YamaguchiShort, YAMAGUCHI_FRAMES } from "../../videos/yamaguchi/Yamaguchi";

const Root: React.FC = () => <Composition id="YamaguchiShort" component={YamaguchiShort} durationInFrames={YAMAGUCHI_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
