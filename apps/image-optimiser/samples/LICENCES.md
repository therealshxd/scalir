# Sample photo licences

All four photos come from Pexels and are used under the [Pexels License](https://www.pexels.com/license/) (free for commercial use, no attribution required). Attribution is given here anyway.

| File | Pexels page | Photographer | Licence | Processing |
|---|---|---|---|---|
| `lake-autumn.jpg` | https://www.pexels.com/photo/28831325/ | Beth Fitzpatrick | Pexels License | Resized from 6000x4000 to 3600x2400 and re-encoded as JPEG (ffmpeg, quality 5); metadata stripped. |
| `konigssee.jpg` | https://www.pexels.com/photo/957013/ | Felix Mittermeier | Pexels License | None. Pexels' 3000 px wide download (3000x1462), unchanged. |
| `product-cutout.png` | https://www.pexels.com/photo/flat-lay-of-lipsticks-4022309/ | Suzy Hazelwood | Pexels License | Cropped to the black lipstick (700x760) from the 3000 px wide download, then the near-white background (#F4F4F4, similarity 0.10) was made transparent with ffmpeg `colorkey`. The alpha channel is real, but the keying is simple: a few pixels at the silver ring are partly transparent. |
| `portrait.jpg` | https://www.pexels.com/photo/16155640/ | Enver GÜLMEZ | Pexels License | None. Pexels' 1400 px wide download (1400x2100), unchanged. It is a JPG, not HEIC: no HEIC encoder was available, so replace it with a real HEIC (`portrait.heic`) when one is supplied. |
