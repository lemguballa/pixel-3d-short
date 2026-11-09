// Entry: "Why is the ocean salty?" pixel-3d-short test clip
import React from "react";
import { Composition, registerRoot } from "remotion";
import { SaltyShort, SaltyIso, SaltyMix, SALTY_FRAMES } from "../../videos/salty/Salty";

const Root: React.FC = () => (<>
  <Composition id="SaltyShort" component={SaltyShort} durationInFrames={SALTY_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="SaltyIso" component={SaltyIso} durationInFrames={SALTY_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="SaltyMix" component={SaltyMix} durationInFrames={SALTY_FRAMES} fps={30} width={1080} height={1920} />
</>);
registerRoot(Root);
