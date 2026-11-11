// Entry: "The Women of Weinsberg" (1140, pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { WeinsbergShort, WEINSBERG_FRAMES } from "../../videos/weinsberg/Weinsberg";

const Root: React.FC = () => <Composition id="WeinsbergShort" component={WeinsbergShort} durationInFrames={WEINSBERG_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
