"""Plano 2D de ejemplo (oficina inventada de 16 x 10 m), dibujado desde datos. Los mismos datos servirían para el 3D."""
W,H=16,10
paredes=[((0,0),(16,0)),((16,0),(16,10)),((16,10),(9.2,10)),((7.8,10),(0,10)),((0,10),(0,0)),((4.2,0),(4.2,1.4)),((4.2,2.4),(4.2,4)),((4.2,4),(1.6,4)),((.6,4),(0,4)),((12,0),(12,2.6)),((12,3.6),(12,4.4)),((12,4.4),(13.4,4.4)),((14.4,4.4),(16,4.4)),((12,6.8),(12,8)),((12,9),(12,10)),((12,6.8),(16,6.8))]
nombres=[(2.75,.8,'Sala técnica'),(8,.75,'Administración'),(14,.8,'Reuniones'),(14,9.55,'Gerencia'),(3.0,9.4,'Recepción')]
mesas=[(5.6,2.0),(7.2,2.0),(8.8,2.0),(10.4,2.0),(5.6,4.9),(7.2,4.9),(8.8,4.9),(10.4,4.9)]
P=[(x,y) for x,y in mesas]+[(14,1.75),(14,8.3),(2.2,7.2),(3.9,7.2)]
rack=(1.0,1.0); bus=3.45
def svg(w=1000,toca=False):
    e=w/(W+1.2); X=lambda x:(x+.6)*e; Y=lambda y:(y+.6)*e; o=[]; a=o.append
    a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {(H+1.2)*e:.0f}" class="plano"><g font-family="Rec" text-anchor="middle">')
    for q in paredes: (x0,y0),(x1,y1)=q; a(f'<path d="M{X(x0):.1f} {Y(y0):.1f}L{X(x1):.1f} {Y(y1):.1f}" stroke="#111" stroke-width="{e*.15:.1f}" stroke-linecap="square"/>')
    # bandeja y bajadas, un color por puesto
    C=['#0B5FFF','#FF7A1A','#18A957','#7A4A2C','#8D979F','#B9BFBC','#E5383B','#17191B','#D9AE00','#7A4FE0','#E873A0','#12A5A0']
    a(f'<path d="M{X(1)} {Y(1.5)}V{Y(bus)}H{X(14.6)}" stroke="#CBD0CC" stroke-width="{e*.62:.1f}" fill="none" stroke-linejoin="round"/>')
    for i,(x,y) in enumerate(P):
        d=(i-5.5)*.045; yb=bus+d; xb=1+d
        a(f'<path class="ca" data-n="{i+1:02d}" d="M{X(xb):.1f} {Y(1.5):.1f}V{Y(yb):.1f}H{X(x+(.0)):.1f}V{Y(y+(.38 if y<bus else -.38)):.1f}" stroke="{C[i]}" stroke-width="{e*.04:.1f}" fill="none" stroke-linejoin="round"/>')
    for i,(x,y) in enumerate(P):
        m=round((bus-1.5)+abs(x-1)+abs(y-bus)+4.5)   # más subida, bajada y reserva
        a(f'<g class="pu" data-n="{i+1:02d}" data-m="{m}"'+(f' tabindex="0" role="button" aria-label="Puesto {i+1}"' if toca else '')+'>'); a(f'<rect x="{X(x-.62):.1f}" y="{Y(y-.36):.1f}" width="{1.24*e:.1f}" height="{.72*e:.1f}" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="{X(x):.1f}" y="{Y(y)+e*.13:.1f}" font-size="{e*.36:.1f}" font-weight="700">{i+1:02d}</text></g>')
    x,y=rack; a(f'<rect x="{X(.55):.1f}" y="{Y(.55):.1f}" width="{.9*e:.1f}" height="{.95*e:.1f}" fill="#111"/><text x="{X(1):.1f}" y="{Y(1.12):.1f}" font-size="{e*.26:.1f}" font-weight="700" fill="#fff">Rack</text>')
    for x,y in ((8,6.6),(14,5.6)): a(f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="{e*.3:.1f}" fill="#fff" stroke="#0B5FFF" stroke-width="2.4"/><g fill="none" stroke="#0B5FFF" stroke-width="2.2" stroke-linecap="round">'+''.join(f'<path d="M{X(x)-r*e:.1f} {Y(y)+.02*e:.1f}a{r*e:.1f} {r*e:.1f} 0 0 1 {2*r*e:.1f} 0"/>' for r in (.08,.17))+'</g>')
    for x,y,t in nombres: a(f'<text x="{X(x):.1f}" y="{Y(y):.1f}" font-size="{e*.30:.1f}" fill="#4a504d">{t}</text>')
    a(f'<g stroke="#4a504d" stroke-width="1.2"><path d="M{X(0)} {Y(10.38)}H{X(16)}M{X(0)} {Y(10.26)}v{.24*e}M{X(16)} {Y(10.26)}v{.24*e}"/></g><rect x="{X(7.3)}" y="{Y(10.22)}" width="{1.4*e}" height="{.34*e}" fill="#fff"/><text x="{X(8)}" y="{Y(10.48)}" font-size="{e*.28:.1f}" fill="#4a504d">16,00 m</text>')
    a('</g></svg>'); return ''.join(o)
