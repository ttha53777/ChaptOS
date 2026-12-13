from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
for filename,weight,alias in [('BricolageGrotesque',800,'Display'),('Inter',650,'UI'),('Inter',450,'Body'),('IBMPlexMono-500',0,'Mono'),('Caveat-500_700',700,'Hand')]:
 f=TTFont(('../../assets/fonts/' if alias!='Hand' else '../time-together/media/')+filename+'.woff2')
 if weight: f=instantiateVariableFont(f,{'wght':weight})
 f.flavor=None
 f.save('media/'+alias+'.ttf')
