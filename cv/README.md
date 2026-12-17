# CV

`cv_bouguerra.tex` is the source of the CV linked from the portfolio
(`public/cv/Lakhdar_Bouguerra_CV.pdf`).

To update it, edit the `.tex` file, then rebuild the PDF:

```sh
cd cv
pdflatex cv_bouguerra.tex
cp cv_bouguerra.pdf ../public/cv/Lakhdar_Bouguerra_CV.pdf
```

Put a `cv_photo.png` next to the `.tex` file to add the round photo in the header.
Needs TeX Live with the `sourcesanspro`, `titlesec`, `enumitem` and `tikz` packages.
