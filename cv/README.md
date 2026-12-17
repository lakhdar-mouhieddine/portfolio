# CV

Two versions of the CV are linked from the portfolio:

| Source | PDF |
| --- | --- |
| `cv_bouguerra_en.tex` (English, the main one) | `public/cv/Lakhdar_Bouguerra_CV_EN.pdf` |
| `cv_bouguerra.tex` (French) | `public/cv/Lakhdar_Bouguerra_CV.pdf` |

Keep the two in step when you change one.

To update it, edit the `.tex` file, then rebuild the PDF:

```sh
cd cv
pdflatex cv_bouguerra_en.tex && pdflatex cv_bouguerra_en.tex
pdflatex cv_bouguerra.tex && pdflatex cv_bouguerra.tex
cp cv_bouguerra_en.pdf ../public/cv/Lakhdar_Bouguerra_CV_EN.pdf
cp cv_bouguerra.pdf ../public/cv/Lakhdar_Bouguerra_CV.pdf
```

Put a `cv_photo.png` next to the `.tex` files to add the round photo in the header.
Needs TeX Live with the `sourcesanspro`, `titlesec`, `enumitem` and `tikz` packages.
