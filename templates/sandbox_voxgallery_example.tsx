// Sandbox entry: converted voxel models per pack (pixel-3d-short skill, templates/pixel/VoxGallery.tsx). inputProps { pack }
import React from "react";
import { Composition, registerRoot } from "remotion";
import { VoxGallery, VOX_GALLERY_FRAMES } from "../../videos/pixeltest/VoxGallery";

const Root: React.FC = () => <Composition id="VoxGallery" component={VoxGallery} durationInFrames={VOX_GALLERY_FRAMES} fps={30} width={1920} height={1080} />;
registerRoot(Root);
