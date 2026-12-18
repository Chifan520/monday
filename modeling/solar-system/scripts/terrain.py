"""Procedural geological illustrations. All arrays are north-first, longitude wraps.
Generate at build time only. Nothing here runs in the browser.
"""
import numpy as np

# Characteristic colour of the younger deposits and of the older ground.
PALETTES = {
    'phobos': ('645853', 'c3a990'), 'deimos': ('77665a', 'c6ac90'),
    'io': ('af7030', 'ffea9d'), 'europa': ('aa7660', 'f3e9d8'),
    'ganymede': ('4d443d', 'd7caba'), 'callisto': ('372e29', 'b5a28b'),
    'mimas': ('8e8f96', 'ece9e4'), 'enceladus': ('8daaba', 'f4fbff'),
    'titan': ('a45620', 'ffd682'), 'miranda': ('585557', 'd8d1c9'),
    'titania': ('665852', 'bdaea1'), 'triton': ('82756d', 'e6ded6'),
    'halley': ('393434', 'b0a394'), 'hale-bopp': ('454247', 'aea8a1'),
    '67p': ('453f3c', 'b7a99e')
}
W, H = 2048, 1024
COMETS = ('halley', 'hale-bopp', '67p')


def rgb(hex_string):
    return np.array(list(bytes.fromhex(hex_string)), 'f') / 255


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)


def smooth(a, b, t):
    u = np.clip((t - a) / (b - a), 0, 1)
    return u*u*(3-2*u)


def noise(rng, scale):
    """Latitude-aware smooth noise on a closed UV chart."""
    u = (np.arange(W, dtype='f') + .5) * 2 * scale / W
    v = (np.arange(H, dtype='f') + .5) * scale / H
    i = u.astype('i')
    j = v.astype('i')
    grid = rng.standard_normal((scale + 1, 2 * scale), dtype='f')
    grid[0, :] = grid[0, 0]
    grid[-1, :] = grid[-1, 0]
    row = mix(grid[:, i], grid[:, (i+1) % (2*scale)], smooth(0, 1, u-i))
    return mix(row[j], row[j+1], smooth(0, 1, v-j)[:, None])


class Terrain:
    def __init__(self, key):
        self.key = key
        self.rng = np.random.default_rng(int.from_bytes(key.encode(), 'big'))
        self.lon = ((np.arange(W, dtype='f')+.5)/W-.5)*(2*np.pi)
        self.lat = (.5-(np.arange(H, dtype='f')+.5)/H)[:, None]*np.pi
        self.x = np.cos(self.lat)*np.sin(self.lon)
        self.y = np.sin(self.lat)
        self.z = np.cos(self.lat)*np.cos(self.lon)
        self.broad = self.field(3, 6)
        self.medium = self.field(25, 5)
        self.grain = self.field(170, 4)
        # Relief in texels, converted to slope and local radii below.
        self.height = 2.4*self.broad + 1.5*self.medium + .38*self.grain
        self.tint = .48 + .31*self.broad + .17*self.medium + .11*self.grain
        k = key
        if k == 'titan':
            # Haze hides the terrain in visible light. Avoid hard-edged coastlines.
            lat = self.lat+.013*self.broad+.004*self.medium
            self.tint = (.68-.42*self.y**2+.047*np.sin(lat*14)+.017*np.sin(lat*51)
                         +.048*self.broad+.016*self.medium+.005*self.grain)
            self.height *= .014
        elif k in ('phobos', 'deimos'):
            self.height *= 1.65 if k == 'phobos' else .9
            if k == 'phobos':
                self.impact(-.30, .16, .39, 1, peak=False)
                for i in range(5):
                    self.scars(1, 6+i, .006, .085)
            else:
                self.impact(-.46, -.16, .147, .67, peak=False)
                self.impact(.3, .33, .105, .88, peak=False)
        elif k == 'mimas':
            self.tint += .1
            self.impact(-.31, .045, .34, 1, peak=True)
        elif k == 'ganymede':
            self.tint += .29*np.tanh(6*self.broad)
            self.scars(48, 8, .013, .38)
        elif k == 'callisto':
            self.tint *= .61
            self.impact(-.38, .1, .18, 1, rings=True)
            self.impact(2.34, -.08, .115, .7, rings=True)
        elif k == 'miranda':
            self.scars(12, 3, .012, .18)
            self.corona(-.37, -.25, .46, 1)
            self.corona(.4, .6, .32, -1)
            self.corona(2.47, -.47, .48, .3)
        elif k == 'titania':
            self.scars(18, 2, .014, .26)
            self.impact(.38, -.26, .22, .78)
        elif k in ('europa', 'enceladus'):
            self.height *= .28
            self.tint = .84+.074*self.broad+.043*self.medium+.034*self.grain
            self.scars(54 if k == 'europa' else 32, 2, .009, .41)
            self.scars(110 if k == 'europa' else 49, 1, .0038, .22)
            if k == 'enceladus':
                # Four nearly parallel fissures in the southern cap.
                normal = self.x+.012*self.medium+.004*self.grain
                cap = smooth(-.65, -.92, self.y)*smooth(.65, .44, np.abs(self.z))
                for j in (-1.5, -.5, .5, 1.5):
                    d = (normal-.105*j)/.023
                    self.tint -= .68*cap*np.exp(-d*d)
                    self.height -= 1.78*cap*np.exp(-d*d)
        elif k == 'io':
            self.height *= .35
            self.tint = .67+.17*self.broad+.12*self.medium+.055*self.grain-.43*self.y**4
        elif k == 'triton':
            self.height *= .50
            self.tint = .57+.19*self.broad+.091*self.medium+.034*self.grain
            self.scars(16, 2, .01, .14)
        elif k in COMETS:
            # Strata, worn scarps, smooth dust basins and broken terrain.
            self.height *= 2.3
            terraces = self.y*11 + self.broad*2 + 1.35*self.medium + .34*self.grain
            broken = smooth(-.52, .41, self.medium+.6*self.broad)
            ledge = np.tanh(4*np.sin(terraces*4))*broken
            self.height += 1.45*ledge + .6*broken*self.grain
            self.tint = .53 + .21*self.broad+.085*ledge+.09*self.medium+.132*broken*self.grain
        count = {'io': 0, 'titan': 0, 'phobos': 650, 'deimos': 370, 'ganymede': 3100,
                 'europa': 43, 'callisto': 9600, 'enceladus': 570, 'mimas': 5300,
                 'triton': 185, 'titania': 3800, 'miranda': 1900}.get(k, 740)
        for _ in range(count):
            # A truncated distribution avoids piling the entire upper tail
            # into identical large craters. Preserve rare multi-ring basins.
            slope = 1.52 if k in ('ganymede', 'callisto', 'mimas') else 1.32
            r = .004/(.006+.994*self.rng.random())**(1/slope)
            lat = np.arcsin(self.rng.uniform(-1, 1))
            if k == 'enceladus' and lat < -.32:
                continue
            self.impact(self.rng.uniform(-np.pi, np.pi), lat, r, self.rng.uniform(.24, .95),
                        peak=r > .08 and k not in COMETS)
        self.albedo = mix(*map(rgb, PALETTES[key]), self.tint[..., None])
        if k == 'io':
            self.volcanoes()
        if k == 'triton':
            self.frost()
        # Subtle occlusion is baked into the base colour. Directional shadows
        # come from the view-space normal, including on the irregular meshes.
        pit = sum(np.roll(self.height, n, axis) for n in (-3, 3) for axis in (0, 1))*.25-self.height
        self.albedo *= (1 - .12*np.clip(pit, -.38, 1.5))[..., None]

    def field(self, base, octaves):
        return sum(noise(self.rng, base*2**i)*(.62**i) for i in range(octaves))*.75

    def impact(self, lon, lat, r, power, peak=False, rings=False):
        # Evaluate a geodesic distance only in the affected patch, including
        # across the date line. A small amount of noise breaks the crater rim.
        extent = r*(4 if rings else 1.74)
        dx = np.arcsin(min(1, np.sin(extent)/np.cos(lat))) if abs(lat)+extent<np.pi/2 else np.pi
        u = int((.5+lon/(2*np.pi))*W)
        v = int((.5-lat/np.pi)*H)
        w, h = min(W//2, int(dx*H/np.pi)+2), int(extent*H/np.pi)+2
        ids = np.ix_(np.arange(max(0,v-h), min(H,v+h+1)), np.arange(u-w,u+w)%W)
        d = np.sqrt(np.maximum(0, 2-2*(np.cos(lat)*(self.x[ids]*np.sin(lon)
                    + self.z[ids]*np.cos(lon))+np.sin(lat)*self.y[ids[0], 0])))/r
        d *= 1+.031*self.medium[ids]+.021*self.grain[ids]
        wall = np.exp(-((d-1)*6.4)**2)
        inner = smooth(.99, .39, d)
        ejecta = np.exp(-((d-1.16)*3.6)**2)
        floor = -.154*inner + .045*wall
        if peak:
            floor += .107*np.exp(-(d*5)**2)
        if rings:
            folds = np.sin(d*29)*smooth(1, 1.6, d)*smooth(3.7, 1.4, d)
            floor = .026*folds
            self.tint[ids] += .53*inner+.26*folds
        self.height[ids] += floor*(r*H/np.pi)*power
        shine = .53 if self.key in ('callisto', 'ganymede') else .24
        self.tint[ids] += (shine*(wall+.54*ejecta)-.24*inner)*power

    def scars(self, count, strands, width, strength):
        # Warped great-circle arcs with tapered ends and paired raised banks.
        x, y, z = self.x, self.y, self.z
        warp = .045*self.broad+.012*self.medium+.002*self.grain
        for _ in range(count):
            a, b = self.rng.uniform(-np.pi, np.pi), self.rng.uniform(-1.45, 1.45)
            if self.key == 'phobos':
                b = self.rng.uniform(1.1, 1.52)
            perp = (x*np.sin(a)+z*np.cos(a))*np.cos(b)+y*np.sin(b)
            offset = self.rng.uniform(-.62, .62)
            gate = smooth(-.34, .40, x*np.cos(a)-z*np.sin(a))
            spread = self.rng.uniform(.48, 1.36)
            d = (perp+warp*spread-offset)/(width*spread)
            if strands > 2:
                gate *= smooth(strands*1.9, strands*.53, np.abs(d))
                if self.key == 'ganymede':
                    gate *= smooth(-.4, .1, self.broad)
                d = np.sin(d)*1.85
            bank = np.exp(-(d*d))
            if strands == 2:
                bank -= .44*np.exp(-((np.abs(d)-1.76)**2)*2.1)
            self.tint -= gate*strength*bank
            self.height -= gate*bank*width*114

    def corona(self, lon, lat, r, skew):
        xx = (self.x*np.cos(lon)-self.z*np.sin(lon))/r
        yy = (self.y-np.sin(lat))/r+.2*xx*skew
        d = (np.abs(xx)**3+np.abs(yy)**3)**(1/3)+.057*self.broad+.024*self.medium
        cover = smooth(1, .94, d)*smooth(0, .4, self.x*np.sin(lon)+self.z*np.cos(lon))
        folds = np.cos(55*d)*smooth(.37, .65, d)
        chevron = np.exp(-((yy-.54*np.abs(xx)+.25)*8)**2)
        self.tint = mix(self.tint, .32+.21*folds+.55*chevron+.075*self.grain, cover)
        self.height += cover*(1.84*folds+1.72*chevron-2.2)

    def volcanoes(self):
        self.albedo = mix(self.albedo, rgb('eee3c0'),
                          (.71*smooth(.25, 1.1, self.medium-self.broad))[...,None])
        for i in range(118):
            a = self.rng.uniform(-np.pi, np.pi)
            b = self.rng.uniform(-1.26, 1.26)
            radius = self.rng.uniform(.012, .11)
            if i == 0:
                a, b, radius = -.43, -.24, .25
            dot = (self.x*np.sin(a)+self.z*np.cos(a))*np.cos(b)+self.y*np.sin(b)
            mask = dot>np.cos(radius*1.84)
            d = np.sqrt(np.maximum(0, 2-2*dot[mask]))/radius
            d += .13*self.medium[mask]+.085*self.grain[mask]
            plume = .47*np.exp(-d*d)+.65*np.exp(-((d-.94)*4.9)**2)
            self.albedo[mask] = mix(self.albedo[mask], rgb('b33915'), plume[:, None])
            self.albedo[mask] = mix(self.albedo[mask], rgb('3c2718'), smooth(.39, .21, d)[:, None])
            self.height[mask] += radius*4*(np.exp(-d*d)-1.53*smooth(.39, .29, d))

    def frost(self):
        cap = smooth(-.22, -.42, self.y+.091*self.medium+.041*self.broad)
        self.albedo = mix(self.albedo, rgb('f8dfd2'), (.86*cap)[...,None])
        for _ in range(28):
            a = self.rng.uniform(-np.pi, np.pi)
            b = self.rng.uniform(-1.32, -.48)
            dx = np.sin(self.lon-a)*np.cos(b)
            dy = self.lat-b+dx*.21+.006*self.medium
            trail = smooth(-.12, -.015, dx)*smooth(.021, 0, dx)
            trail *= (np.cos(self.lon-a) > 0)
            self.albedo *= 1-(.51*trail*np.exp(-(dy/.011)**2))[...,None]

    def normals(self):
        east = np.roll(self.height, 1, 1)-np.roll(self.height, -1, 1)
        south = np.gradient(self.height, axis=0)
        normal = np.stack((east*.5/np.maximum(.26, np.cos(self.lat)), south,
                           np.ones_like(south)), axis=2)
        return .5+.5*normal/np.linalg.norm(normal, axis=2, keepdims=True)
