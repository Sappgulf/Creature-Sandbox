"""Original, deterministic 2D field-guide art. No third-party assets.
Generate the checked-in SVG sheets without changing frame contracts or creatures.
"""
from pathlib import Path
import math, random

ROOT = Path(__file__).resolve().parents[1] / "creature-sim/assets/sprites"


def sheet(folder, key, frames, size):
    path = ROOT / folder / (key + ".svg")
    body = "".join(f'<g transform="translate({i*size} 0)">{frame}</g>' for i, frame in enumerate(frames))
    path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{size*len(frames)}" height="{size}" viewBox="0 0 {size*len(frames)} {size}" fill="none">{body}</svg>\n')


def ellipse(x,y,rx,ry,fill,extra=""):
    return f'<ellipse cx="{x:.2f}" cy="{y:.2f}" rx="{rx:.2f}" ry="{ry:.2f}" fill="{fill}" {extra}/>'


def circle(x,y,r,fill,extra=""):
    return ellipse(x,y,r,r,fill,extra)


def path(d,fill="none",stroke="none",width=1,extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def rect(x,y,w,h,fill,rx=0,extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" {extra}/>'


def shade(x,y,rx,ry,alpha=.35):
    return ellipse(x+3,y+1,rx+2,ry+1,"#14281f",f'opacity="{alpha*.5}"')+ellipse(x,y,rx,ry,"#18271e",f'opacity="{alpha}"')


def leaf(x,y,angle,l,w,base,lit,shadow="#274634"):
    return (f'<g transform="translate({x:.2f} {y:.2f}) rotate({angle:.1f})">'
            +path(f"M0 0 Q{-w:.2f} {-l*.5:.2f} 0 {-l:.2f} Q{w:.2f} {-l*.47:.2f} 0 0Z",base,shadow,0.8)
            +path(f"M0 -1 Q{-w*.22:.2f} {-l*.62:.2f} 0 {-l*.91:.2f}","none",lit,.9)
            +"</g>")


def tuft(i):
    rng=random.Random(900+i)
    s=shade(48,85,31,7,.32)
    # broad, soft blades mixed with bronze seed heads; low contrast versus forage.
    colors=["#3d6442","#537947","#66834b","#739059","#476b49"]
    for k in range(10):
        x=25+k*5+rng.uniform(-2,2); y=84+rng.uniform(-4,3)
        h=rng.uniform(24,63); angle=(k-4.5)*8+rng.uniform(-12,12)
        s+=leaf(x,y,angle,h,rng.uniform(3.3,6.5),colors[k%5],"#8fa974", "#35543c")
    if i%3==1:
        for k in range(3):
            x=30+k*17;y=34+k*7
            s+=path(f"M{x} 84 Q{x+5} 63 {x-3} {y}","none","#7c8950",1.7)
            s+=ellipse(x-3,y,3,7,"#b9a76a",'transform="rotate(-12 '+str(x-3)+' '+str(y)+')"')
    return s


def fern(i):
    rng=random.Random(150+i);s=shade(48,86,35,9,.34)
    for k,ang in enumerate([-64,-40,-18,12,37,63]):
        l=rng.uniform(42,64)
        s+=f'<g transform="translate(48 86) rotate({ang})">'
        s+=path(f"M0 0 Q-2 {-l*.58:.1f} 0 {-l:.1f}","none","#789357",1.6)
        for j in range(1,6):
            yy=-l*j/6
            for side in [-1,1]:
                s+=leaf(0,yy,side*(48+j*3),l*(.30-j*.027),4.1,"#53794b","#8ca267","#36583d")
        s+="</g>"
    return s


def flower(i):
    rng=random.Random(240+i)
    palette=[("#ca806f","#e2b394"),("#c9ae71","#ecd9a3"),("#8b9ec2","#c3cbd7"),("#d5cfb0","#f1e5c5"),
             ("#9a88ad","#c6b2cd"),("#beaa83","#efe2b7"),("#889c69","#aebe88"),("#b492b8","#d8c4d4")]
    petal,light=palette[i]
    s=shade(48,86,27,6,.28)
    for k in range(4):
        s+=leaf(36+k*8,83,(k-1.5)*22,rng.uniform(20,31),6,"#486e49","#819a63")
    for x,y,r in [(29,48,9),(49,29,11),(67,53,8)]:
        s+=path(f"M48 84 Q{x+3} 64 {x} {y}","none","#466c42",3)
        s+=leaf(x, y+21, -43 if x<48 else 40,20,5,"#60814d","#a0af75")
        for j in range(5):
            a=j*72
            s+=ellipse(x,y-r*.63,r*.67,r*.92,petal,f'transform="rotate({a} {x} {y})" stroke="#665e51" stroke-width="0.6"')
            s+=ellipse(x,y-r*.77,r*.3,r*.46,light,f'transform="rotate({a} {x} {y})" opacity=".7"')
        s+=circle(x,y,r*.42,"#cba24c",'stroke="#8c713e" stroke-width="1"')
        s+=circle(x-1.3,y-1.4,r*.18,"#e8d498")
    return s


def rock(i):
    rng=random.Random(560+i);s=shade(48,80,36,10,.34)
    # Layered stratified rocks, small companion stones and moss.
    forms=[(18,62,25,20),(46,54,34,29),(72,74,19,13)]
    if i==3: forms=[(46,66,39,18),(20,78,10,10)]
    if i==7: forms=[(48,52,21,39),(70,75,15,12)]
    for j,(x,y,w,h) in enumerate(forms):
        c=["#6f7773","#858a7c","#949484"][j%3]
        d=f"M{x-w*.8:.1f} {y+h*.45:.1f} L{x-w:.1f} {y-h*.15:.1f} L{x-w*.42:.1f} {y-h*.82:.1f} L{x+w*.15:.1f} {y-h:.1f} L{x+w*.76:.1f} {y-h*.45:.1f} L{x+w*.9:.1f} {y+h*.48:.1f} L{x+w*.25:.1f} {y+h*.75:.1f}Z"
        s+=path(d,c,"#48584e",1.5)
        s+=path(f"M{x-w:.1f} {y-h*.15:.1f} L{x-w*.42:.1f} {y-h*.82:.1f} L{x+w*.15:.1f} {y-h:.1f} L{x+w*.76:.1f} {y-h*.45:.1f} L{x+w*.12:.1f} {y:.1f}Z","#abb09b")
        s+=path(f"M{x+w*.12:.1f} {y:.1f} L{x+w*.76:.1f} {y-h*.45:.1f} L{x+w*.9:.1f} {y+h*.48:.1f} L{x+w*.25:.1f} {y+h*.75:.1f}Z","#525d58")
        s+=path(f"M{x-w*.42:.1f} {y-h*.82:.1f} l{w*.23:.1f} {h*.35:.1f} l{-w*.15:.1f} {h*.12:.1f}","none","#676e65",1)
        if i%3==1 or i==4:
            for k in range(4):
                ax=x+rng.uniform(-w*.35,w*.22);ay=y-h*.48+rng.uniform(-3,7)
                s+=ellipse(ax,ay,w*.16,h*.14,"#63804b")
                s+=ellipse(ax-2,ay-2,w*.07,h*.05,"#94a65d")
    return s


def canopy(i):
    rng=random.Random(70+i)
    s=shade(48,84,39,10,.46)
    # trunks remain small under broad, readable crowns.
    s+=path("M41 89 L43 44 L52 43 L56 89 Q48 94 41 89Z","#72583d","#463c2a",2)
    s+=path("M46 85 L47 49","none","#b58d57",2)
    if i==6:
        s+=path("M46 55 Q32 40 20 19 M50 48 Q65 35 75 13 M46 41 L42 9","none","#846749",5)
        s+=path("M21 20 L12 14 M74 15 L87 9","none","#b18b58",2)
        return s
    if i in (1,4):
        for j,(y,w,h) in enumerate([(76,35,37),(59,30,33),(43,24,31),(30,16,23)]):
            c=["#325d4e","#416f59","#527e62","#6b9270"][j]
            d=f"M{48-w} {y} Q{48-w*.65} {y-4} 48 {y-h} Q{48+w*.7} {y-5} {48+w} {y} Q48 {y+7} {48-w} {y}Z"
            s+=path(d,c,"#2d543e",1.5)
            s+=path(f"M{48-w} {y} Q{48-w*.6} {y-4} 48 {y-h} L42 {y-2}Z","#8cab79",extra='opacity=".43"')
            if i==4:s+=path(f"M48 {y-h} L{48-w*.55} {y-h*.37} Q48 {y-h*.24} {48+w*.64} {y-h*.36}Z","#b9c9be")
        return s
    pals=[("#355e3f","#52794b","#769457"),("#355e3f","#52794b","#769457"),
          ("#725e3e","#a07642","#c9a457"),("#3d6648","#5a8150","#83a463"),
          ("#355e3f","#52794b","#769457"),("#6f6856","#a08b8b","#c8aba8"),
          ("#355e3f","#52794b","#769457"),("#3a6b60","#538878","#77a090")]
    dark,mid,light=pals[i]
    cy=54 if i==3 else 39
    if i==3: s=shade(48,84,37,11,.46)
    for x,y,r in [(28,cy+13,20),(67,cy+11,19),(46,cy+19,24),(31,cy-4,22),(64,cy-5,22),(48,cy-15,23)]:
        pts=[]
        for k in range(11):
            a=math.pi*2*k/11;rr=r*rng.uniform(.83,1.13)
            pts.append((x+math.cos(a)*rr,y+math.sin(a)*rr*.88))
        # Smooth irregular silhouette using a single closed polygon and layered foliage.
        d="M"+" L".join(f"{px:.1f} {py:.1f}" for px,py in pts)+"Z"
        s+=path(d,mid,dark,2)
        s+=ellipse(x-5,y-6,r*.69,r*.52,light, 'opacity=".67"')
        for _ in range(4):
            lx=x+rng.uniform(-r*.45,r*.35);ly=y+rng.uniform(-r*.48,r*.32)
            s+=ellipse(lx,ly,3.8,2.1,light,'opacity=".6"')
    if i==3:
        # Non-edible scenery shrubs use pale blossoms, not the red forage cue.
        for _ in range(6):
            x=rng.uniform(22,74);y=rng.uniform(42,74);s+=circle(x,y,2.1,"#d7d2a0")
    if i==7:
        for k in range(10):
            x=22+k*5;s+=path(f"M{x} 42 Q{x+3} 60 {x-1} 79","none","#689987",2)
    return s


def food(kind,i):
    # A visible dark outline and strong edible hues distinguish these from scenery.
    count=max(2,5-i//2); s=shade(24,33,17,5,.44)
    if kind=="grass":
        for k in range(count):
            x=11+k*26/(count-1)
            s+=leaf(x,32,(k-count/2)*16,18+(k%3)*3,6,"#85bf51","#d5e696","#30582c")
        s+=ellipse(24,33,12,3,"#45683a")
    elif kind=="berries":
        for x,ang in [(13,-56),(24,0),(35,55)]:
            s+=leaf(x,32,ang,14,7,"#6f9848","#b6c875","#395a36")
        for k in range(count):
            x=14+(k%3)*10+(k//3)*3;y=20+(k//3)*9+(k%2)*2
            s+=circle(x,y,7,"#bc4655",'stroke="#783644" stroke-width="1.5"')
            s+=ellipse(x-2,y-2,3,2,"#ef9290")
    else:
        golden=kind=="golden_fruit"
        main="#e5b54c" if golden else "#e99a4a"
        dark="#966831" if golden else "#a45c36"
        light="#fff2a6" if golden else "#ffd284"
        # Diminished stock visibly shrinks the fruit; remains identifiable.
        ry=13-i*.45;rx=14-i*.23
        s+=ellipse(24,22,rx,ry,dark)
        s+=ellipse(23,20,rx-2,ry-2,main)
        s+=ellipse(19,15,4.5,3.5,light)
        s+=path("M24 11 Q25 6 29 6","none","#76563a",2.1)
        s+=leaf(26,12,64,11,5,"#638d4a","#a9bf73")
        if golden:
            for x,y in [(9,12),(39,21),(14,35)]:
                s+=path(f"M{x-3} {y} L{x} {y-4} L{x+3} {y} L{x} {y+4}Z","#ffe89a")
    return s


def rivets(points):
    return "".join(circle(x,y,2,"#e2d7b9",'stroke="#605e4f" stroke-width=".7"') for x,y in points)


def platform(accent="currentColor",rx=40):
    s=shade(48,78,rx,12,.52)
    s+=ellipse(48,59,rx,29,"#3d4946",'stroke="#263934" stroke-width="2"')
    s+=ellipse(48,50,rx,28,"#707d72",'stroke="#354940" stroke-width="2"')
    s+=ellipse(48,48,rx-5,22,"#b4b6a1")
    s+=ellipse(48,49,rx-9,18,accent,'opacity=".75" stroke="#43544a" stroke-width="1.5"')
    s+=rivets([(48-rx+4,53),(48+rx-4,53),(48,28),(48,72)])
    return s


def arrow(x,y,s=1,color="#f4e9c7"):
    return f'<g transform="translate({x} {y}) scale({s})">'+path("M-9 -5 L2 -5 L2 -12 L15 0 L2 12 L2 5 L-9 5Z",color,"#4c6153",1)+"</g>"


def prop(kind,i):
    phase=math.sin(i/12*math.tau)
    s=platform()
    if kind=="bounce":
        s+=ellipse(48,48,26,15,"#514265",'stroke="#d1cbbe" stroke-width="2"')
        s+=ellipse(48,43+phase*2,23,11,"currentColor",'stroke="#f3e6d1" stroke-width="2" opacity=".9"')
        s+=path("M36 50 L48 39 L60 50 M42 51 L48 45 L54 51","none","#f5ead1",3)
    elif kind=="spring":
        h=phase*4
        s+=ellipse(48,60,24,8,"#536357")
        d=f"M48 62 L61 56 L35 50 L61 44 L35 {38+h:.1f} L60 {32+h:.1f}"
        s+=path(d,"none","#34483d",11)+path(d,"none","#a9bd91",7)+path(d,"none","#ddeaaf",2)
        s+=ellipse(48,30+h,27,10,"#3c5640",'stroke="#d7dfba" stroke-width="2"')
        s+=ellipse(48,27+h,27,9,"currentColor",'stroke="#718a65" stroke-width="2"')
        s+=path(f"M36 {27+h:.1f} Q48 {20+h:.1f} 60 {27+h:.1f}","none","#dbefbb",2)
    elif kind=="spinner":
        s+=ellipse(48,50,29,24,"#4f6260",'stroke="#bdcbc3" stroke-width="2"')
        for a in range(0,360,120):
            s+=f'<g transform="translate(48 49) rotate({a})">'+path("M-7 -4 Q-19 -30 0 -34 Q16 -30 12 -12 L4 4Z","currentColor","#37565a",2)+path("M-1 -27 L5 -11","none","#d8e7d3",2)+"</g>"
        s+=circle(48,49,10,"#bdc9bf",'stroke="#4a5f5b" stroke-width="3"')+circle(46,47,4,"#edf1ce")
    elif kind=="seesaw":
        s+=path("M34 66 L48 38 L62 66Z","#465b50","#293f35",2)+circle(48,47,7,"#c5b58d")
        s+=f'<g transform="translate(48 43) rotate({phase*4:.1f})">'+rect(-39,-7,78,15,"#6d5038",5,'stroke="#483e2c" stroke-width="2"')+rect(-39,-10,78,12,"#b89a63",4)+rect(-34,-10,15,12,"currentColor",3)+rect(19,-10,15,12,"currentColor",3)+"</g>"
    elif kind in ("conveyor","slope"):
        s=shade(48,69,42,20,.5)+rect(7,22,82,56,"#4b5a56",9,'stroke="#2a4037" stroke-width="2"')+rect(8,17,80,52,"#a4ad9c",8)
        if kind=="conveyor":
            s+=rect(13,23,70,40,"#3d4e49",5)
            for k in range(7):
                x=17+(k*11+i*.8)%66
                s+=path(f"M{x:.1f} 26 L{x:.1f} 60","none","#70877a",4)
        else:
            s+=path("M13 61 L81 23 L81 62Z","#b9c6bd","#4e6860",2)+path("M13 61 L81 23 L81 31 L28 61Z","currentColor","#5c7a72",1)
        s+=arrow(48,43,.68)
        s+=rivets([(12,20),(84,20),(12,66),(84,66)])
    elif kind=="fan":
        s=shade(39,73,30,14,.5)+rect(9,29,54,48,"#a5af9f",9,'stroke="#314941" stroke-width="2"')
        s+=circle(37,49,23,"#425854",'stroke="#c8cdb4" stroke-width="3"')
        for a in range(0,360,90):
            s+=f'<g transform="translate(37 49) rotate({a+i*30})">'+path("M-3 -4 Q-18 -19 -2 -20 Q9 -17 8 -6Z","currentColor","#688f8d",1)+"</g>"
        s+=circle(37,49,5,"#c9c8ac")
        for y in [36,49,62]:s+=path(f"M65 {y} Q77 {y-3} 89 {y}","none","#a7d4ce",2.5)+arrow(83,y,.25)
    elif kind=="sticky":
        s+=ellipse(48,49,29,19,"#a86588",'stroke="#e1c9b7" stroke-width="2" opacity=".85"')
        for x,y in [(31,48),(43,37),(59,53),(66,42),(39,60)]:
            s+=ellipse(x,y,7,4,"currentColor",'stroke="#70566b" stroke-width="1" opacity=".7"')
            s+=ellipse(x-2,y-1,3,1.5,"#efc9be")
    elif kind=="gravity":
        s=ellipse(48,48,44,40,"#536b69",'opacity=".17" stroke="currentColor" stroke-width="2" stroke-dasharray="5 7"')
        s+=platform(rx=29)
        for a in range(0,360,90):
            s+=f'<g transform="translate(48 47) rotate({a+phase*12})">'+path("M-25 -13 Q-14 -24 -7 -12 L-4 -7","none","currentColor",3)+path("M-10 -8 L-4 -7 L-5 -14","none","#e3dfc4",1.5)+"</g>"
        s+=circle(48,44,15,"#293e4d",'stroke="#a4b5a6" stroke-width="2"')+circle(46,42,9,"currentColor",'opacity=".8"')+circle(43,39,3,"#e7e7ca")
    elif kind in ("button","launch"):
        s+=ellipse(48,45-phase*2,29,19,"#4e6053",'stroke="#aeb9a7" stroke-width="2"')
        s+=ellipse(48,39-phase*2,26,16,"currentColor",'stroke="#e8d2ab" stroke-width="2"')
        if kind=="button":
            s+=circle(48,39-phase*2,9,"#d3a04d",'stroke="#755b33" stroke-width="1.5"')+leaf(50,33-phase*2,52,11,5,"#799d55","#d5d5a1")
        else:
            s+=path(f"M49 {25-phase*2:.1f} L36 {41-phase*2:.1f} L46 {41-phase*2:.1f} L43 {53-phase*2:.1f} L60 {36-phase*2:.1f} L50 {36-phase*2:.1f}Z","#f7e3a7","#755e40",1.5)
    return s


if __name__=="__main__":
    sheet("environment","env_trees",[canopy(i) for i in range(8)],96)
    sheet("environment","env_rocks",[rock(i) for i in range(8)],96)
    sheet("environment","env_flowers",[flower(i) for i in range(8)],96)
    sheet("environment","env_grass",[fern(i) if i%2 else tuft(i) for i in range(8)],96)
    for name in ("grass","berries","fruit","golden_fruit"): sheet("food","food_"+name,[food(name,i) for i in range(8)],48)
    for name in ("bounce","spring","spinner","seesaw","conveyor","slope","fan","sticky","gravity","button","launch"):
        sheet("props","prop_"+name,[prop(name,i) for i in range(12)],96)
    print("19 original sprite sheets generated")
