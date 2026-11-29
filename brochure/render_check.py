# Rasterises the PDF pages to PNGs for a visual check: python render_check.py out_dir
import sys, pypdfium2 as pdfium
pdf = pdfium.PdfDocument('HCS-Vision-Brochure.pdf')
print(len(pdf), 'pages')
for i in range(len(pdf)):
    pdf[i].render(scale=1.6).to_pil().save(f'{sys.argv[1]}/p{i+1}.png')
