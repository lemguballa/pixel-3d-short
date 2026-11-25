// Entry: "The 47 Ronin" (Japan, 1701-1703; pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { RoninShort, RONIN_FRAMES } from "../../videos/ronin/Ronin";

const Root: React.FC = () => <Composition id="RoninShort" component={RoninShort} durationInFrames={RONIN_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
