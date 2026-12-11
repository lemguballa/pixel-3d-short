// Entry: "The Second Button" (pixel-3d-short)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { ButtonShort, ButtonCover, BUTTON_FRAMES } from "../../videos/button/SecondButton";

const Root: React.FC = () => (<>
  <Composition id="ButtonShort" component={ButtonShort} durationInFrames={BUTTON_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="ButtonCover" component={ButtonCover} durationInFrames={BUTTON_FRAMES} fps={30} width={1080} height={1920} />
</>);
registerRoot(Root);
