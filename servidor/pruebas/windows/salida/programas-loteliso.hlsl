// INITIAL HLSL BEGIN

#pragma warning( disable: 3081 3556 3557 3571 )
struct _sIncidentLight_0
{
    float3 _ucolor;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(row_major)
struct rm__sIncidentLight_0
{
    float3 _ucolor;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(column_major)
struct std__sIncidentLight_0
{
    float3 _ucolor;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(row_major)
struct std_rm__sIncidentLight_0
{
    float3 _ucolor;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(column_major)
struct std_fp__sIncidentLight_0
{
    float3 _ucolor;
    float pad_0;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sIncidentLight_0
{
    float3 _ucolor;
    float pad_1;
    float3 _udirection;
    bool _uvisible;
};
#pragma pack_matrix(column_major)
struct _sReflectedLight_0
{
    float3 _udirectDiffuse;
    float3 _udirectSpecular;
    float3 _uindirectDiffuse;
    float3 _uindirectSpecular;
};
#pragma pack_matrix(row_major)
struct rm__sReflectedLight_0
{
    float3 _udirectDiffuse;
    float3 _udirectSpecular;
    float3 _uindirectDiffuse;
    float3 _uindirectSpecular;
};
#pragma pack_matrix(column_major)
struct std__sReflectedLight_0
{
    float3 _udirectDiffuse;
    float3 _udirectSpecular;
    float3 _uindirectDiffuse;
    float3 _uindirectSpecular;
};
#pragma pack_matrix(row_major)
struct std_rm__sReflectedLight_0
{
    float3 _udirectDiffuse;
    float3 _udirectSpecular;
    float3 _uindirectDiffuse;
    float3 _uindirectSpecular;
};
#pragma pack_matrix(column_major)
struct std_fp__sReflectedLight_0
{
    float3 _udirectDiffuse;
    float pad_2;
    float3 _udirectSpecular;
    float pad_3;
    float3 _uindirectDiffuse;
    float pad_4;
    float3 _uindirectSpecular;
    float pad_5;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sReflectedLight_0
{
    float3 _udirectDiffuse;
    float pad_6;
    float3 _udirectSpecular;
    float pad_7;
    float3 _uindirectDiffuse;
    float pad_8;
    float3 _uindirectSpecular;
    float pad_9;
};
#pragma pack_matrix(column_major)
struct _sSunLight_0
{
    float3 _udirection;
    float3 _ucolor;
};
#pragma pack_matrix(row_major)
struct rm__sSunLight_0
{
    float3 _udirection;
    float3 _ucolor;
};
#pragma pack_matrix(column_major)
struct std__sSunLight_0
{
    float3 _udirection;
    float3 _ucolor;
};
#pragma pack_matrix(row_major)
struct std_rm__sSunLight_0
{
    float3 _udirection;
    float3 _ucolor;
};
#pragma pack_matrix(column_major)
struct std_fp__sSunLight_0
{
    float3 _udirection;
    float pad_10;
    float3 _ucolor;
    float pad_11;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sSunLight_0
{
    float3 _udirection;
    float pad_12;
    float3 _ucolor;
    float pad_13;
};
#pragma pack_matrix(column_major)
struct _sHemisphereLight_0
{
    float3 _udirection;
    float3 _uskyColor;
    float3 _ugroundColor;
};
#pragma pack_matrix(row_major)
struct rm__sHemisphereLight_0
{
    float3 _udirection;
    float3 _uskyColor;
    float3 _ugroundColor;
};
#pragma pack_matrix(column_major)
struct std__sHemisphereLight_0
{
    float3 _udirection;
    float3 _uskyColor;
    float3 _ugroundColor;
};
#pragma pack_matrix(row_major)
struct std_rm__sHemisphereLight_0
{
    float3 _udirection;
    float3 _uskyColor;
    float3 _ugroundColor;
};
#pragma pack_matrix(column_major)
struct std_fp__sHemisphereLight_0
{
    float3 _udirection;
    float pad_14;
    float3 _uskyColor;
    float pad_15;
    float3 _ugroundColor;
    float pad_16;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sHemisphereLight_0
{
    float3 _udirection;
    float pad_17;
    float3 _uskyColor;
    float pad_18;
    float3 _ugroundColor;
    float pad_19;
};
#pragma pack_matrix(column_major)
struct ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(row_major)
struct rm_ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(column_major)
struct std_ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(row_major)
struct std_rm_ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(column_major)
struct std_fp_ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(row_major)
struct std_rm_fp_ss3559_LuzAdentro_0
{
    float4 _um;
    float4 _uk;
    float4 _uc0;
    float4 _uc1;
    float4 _uc2;
    float4 _uf0;
    float4 _uf1;
    float4 _us;
    float4 _upl;
};
#pragma pack_matrix(column_major)
struct _sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float3 _udiffuseContribution;
    float3 _uspecularColor;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float2 _udfg;
    float3 _umultiScatteringCompensation;
};
#pragma pack_matrix(row_major)
struct rm__sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float3 _udiffuseContribution;
    float3 _uspecularColor;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float2 _udfg;
    float3 _umultiScatteringCompensation;
};
#pragma pack_matrix(column_major)
struct std__sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float3 _udiffuseContribution;
    float3 _uspecularColor;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float2 _udfg;
    float3 _umultiScatteringCompensation;
};
#pragma pack_matrix(row_major)
struct std_rm__sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float3 _udiffuseContribution;
    float3 _uspecularColor;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float2 _udfg;
    float3 _umultiScatteringCompensation;
};
#pragma pack_matrix(column_major)
struct std_fp__sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float pad_20;
    float3 _udiffuseContribution;
    float pad_21;
    float3 _uspecularColor;
    float pad_22;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float pad_23;
    float2 _udfg;
    float pad_24;
    float pad_25;
    float3 _umultiScatteringCompensation;
    float pad_26;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sPhysicalMaterial_0
{
    float3 _udiffuseColor;
    float pad_27;
    float3 _udiffuseContribution;
    float pad_28;
    float3 _uspecularColor;
    float pad_29;
    float3 _uspecularColorBlended;
    float _uroughness;
    float _umetalness;
    float _uspecularF90;
    float _udispersion;
    float pad_30;
    float2 _udfg;
    float pad_31;
    float pad_32;
    float3 _umultiScatteringCompensation;
    float pad_33;
};
#pragma pack_matrix(column_major)
struct _sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
};
#pragma pack_matrix(row_major)
struct rm__sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
};
#pragma pack_matrix(column_major)
struct std__sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
};
#pragma pack_matrix(row_major)
struct std_rm__sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
};
#pragma pack_matrix(column_major)
struct std_fp__sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
    float pad_34;
    float pad_35;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sSunLightShadow_0
{
    float _ushadowIntensity;
    float _ushadowBias;
    float _ushadowNormalBias;
    float _ushadowRadius;
    float2 _ushadowMapSize;
    float pad_36;
    float pad_37;
};
#pragma pack_matrix(column_major)
float float_ctor_int(int x0)
{
    return float(x0);
}
float2 vec2_ctor(float x0, float x1)
{
    return float2(x0, x1);
}
float2 vec2_ctor_int2(int2 x0)
{
    return float2(x0);
}
float3 vec3_ctor(bool3 x0)
{
    return float3(x0);
}
float3 vec3_ctor(float x0)
{
    return float3(x0, x0, x0);
}
float3 vec3_ctor(float x0, float x1, float x2)
{
    return float3(x0, x1, x2);
}
float3 vec3_ctor(float x0, float2 x1)
{
    return float3(x0, x1);
}
float3 vec3_ctor(float2 x0, float x1)
{
    return float3(x0, x1);
}
float3 vec3_ctor_int3(int3 x0)
{
    return float3(x0);
}
float3x3 mat3_ctor(float4x4 x0)
{
    return float3x3(x0[0][0], x0[0][1], x0[0][2], x0[1][0], x0[1][1], x0[1][2], x0[2][0], x0[2][1], x0[2][2]);
}
float4 vec4_ctor(float3 x0, float x1)
{
    return float4(x0, x1);
}
int int_ctor(float x0)
{
    return int(x0);
}
int2 ivec2_ctor(float2 x0)
{
    return int2(x0);
}
int2 ivec2_ctor_int_int(int x0, int x1)
{
    return int2(x0, x1);
}
// Uniforms

uniform float4x4 _uviewMatrix : register(c0);
uniform bool _uisOrthographic : register(c4);
uniform float3 _udiffuse : register(c5);
uniform float3 _uemissive : register(c6);
uniform float _uroughness : register(c7);
uniform float _umetalness : register(c8);
uniform float _uopacity : register(c9);
uniform float _uenvMapIntensity : register(c10);
uniform float3x3 _uenvMapRotation : register(c11);
uniform float3 _ufogColor : register(c14);
uniform float _ufogNear : register(c15);
uniform float _ufogFar : register(c16);
uniform bool _ureceiveShadow : register(c17);
uniform float3 _uambientLightColor : register(c18);
uniform _sSunLight_0 _usunLights[1] : register(c19);
uniform _sHemisphereLight_0 _uhemisphereLights[1] : register(c21);
uniform float4x4 _usunShadowMatrix[4] : register(c24);
uniform float4 _usunShadowCascade[4] : register(c40);
uniform _sSunLightShadow_0 _usunLightShadows[1] : register(c44);
uniform ss3559_LuzAdentro_0 _uuLuz : register(c46);
static const uint _udfgLUT = 0;
static const uint extractedSampler_1 = 1;
static const uint extractedSampler_2 = 2;
static const uint extractedSampler_3 = 3;
uniform Texture2D<float4> textures2D[4] : register(t0);
uniform SamplerState samplers2D[4] : register(s0);
static const uint _uenvMap = 4;
static const uint extractedSampler_4 = 5;
static const uint textureIndexOffsetCube = 4;
static const uint samplerIndexOffsetCube = 4;
uniform TextureCube<float4> texturesCube[2] : register(t4);
uniform SamplerState samplersCube[2] : register(s4);
static const uint extractedSampler_0 = 6;
static const uint extractedSampler_5 = 7;
static const uint textureIndexOffset3D = 6;
static const uint samplerIndexOffset3D = 6;
uniform Texture3D<float4> textures3D[2] : register(t6);
uniform SamplerState samplers3D[2] : register(s6);
static const uint _usunShadowMap[1] = {8};
static const uint textureIndexOffset2D_comparison = 8;
static const uint samplerIndexOffset2D_comparison = 8;
uniform Texture2D textures2D_comparison[1] : register(t8);
uniform SamplerComparisonState samplers2D_comparison[1] : register(s8);
#ifdef ANGLE_ENABLE_LOOP_FLATTEN
#define LOOP [loop]
#define FLATTEN [flatten]
#else
#define LOOP
#define FLATTEN
#endif
// Varyings
static  float3 _uvViewPosition = {0, 0, 0};
static  float3 _uvCo = {0, 0, 0};
static  float2 _uvRm = {0, 0};
static  float _uvFogDepth = {0};
static  float3 _uvNormal = {0, 0, 0};
static  float4 _uvSunShadowWorldPosition = {0, 0, 0, 0};
static  float3 _uvSunShadowWorldNormal = {0, 0, 0};

static float4 out_pc_fragColor = {0, 0, 0, 0};

cbuffer DriverConstants : register(b1)
{
    uint dx_Misc : packoffset(c2.w);
    struct SamplerMetadata
    {
        int baseLevel;
        int wrapModes;
        int2 padding;
        int4 intBorderColor;
    };
    SamplerMetadata samplerMetadata[9] : packoffset(c4);
};

int2 gl_texture2DSize(uint samplerIndex, int lod)
{
    int baseLevel = 0;
    uint width; uint height; uint numberOfLevels;
    textures2D[samplerIndex].GetDimensions(baseLevel, width, height, numberOfLevels);
    width = max(width >> lod, 1);
    height = max(height >> lod, 1);
    return int2(width, height);
}

float4 gl_texture2DLod(uint samplerIndex, float2 t, float lod)
{
    return textures2D[samplerIndex].SampleLevel(samplers2D[samplerIndex], float2(t.x, t.y), lod);
}

float4 gl_texture2DFetch(uint samplerIndex, int2 t, int mip)
{
    return textures2D[samplerIndex].Load(int3(t.x, t.y, mip));
}

int3 gl_texture3DSize(uint samplerIndex, int lod)
{
    const uint textureIndex = samplerIndex - textureIndexOffset3D;
    const uint samplerArrayIndex = samplerIndex - samplerIndexOffset3D;
    int baseLevel = 0;
    uint width; uint height; uint depth; uint numberOfLevels;
    textures3D[textureIndex].GetDimensions(baseLevel, width, height, depth, numberOfLevels);
    width = max(width >> lod, 1);
    height = max(height >> lod, 1);
    depth = max(depth >> lod, 1);
    return int3(width, height, depth);
}

float4 gl_texture3DLod(uint samplerIndex, float3 t, float lod)
{
    const uint textureIndex = samplerIndex - textureIndexOffset3D;
    const uint samplerArrayIndex = samplerIndex - samplerIndexOffset3D;
    return textures3D[textureIndex].SampleLevel(samplers3D[samplerArrayIndex], float3(t.x, t.y, t.z), lod);
}

float4 gl_textureCubeLod(uint samplerIndex, float3 t, float lod)
{
    const uint textureIndex = samplerIndex - textureIndexOffsetCube;
    const uint samplerArrayIndex = samplerIndex - samplerIndexOffsetCube;
    return texturesCube[textureIndex].SampleLevel(samplersCube[samplerArrayIndex], float3(t.x, t.y, t.z), lod);
}

float gl_texture2D_comparison(uint samplerIndex, float3 t)
{
    const uint textureIndex = samplerIndex - textureIndexOffset2D_comparison;
    const uint samplerArrayIndex = samplerIndex - samplerIndexOffset2D_comparison;
    return textures2D_comparison[textureIndex].SampleCmp(samplers2D_comparison[samplerArrayIndex], float2(t.x, t.y), t.z);
}

float gl_texture2D_comparisonLod0(uint samplerIndex, float3 t)
{
    const uint textureIndex = samplerIndex - textureIndexOffset2D_comparison;
    const uint samplerArrayIndex = samplerIndex - samplerIndexOffset2D_comparison;
    return textures2D_comparison[textureIndex].SampleCmpLevelZero(samplers2D_comparison[samplerArrayIndex], float2(t.x, t.y), t.z);
}

;
;
;
;
;
;
;
static float3 sc55 = {0, 0, 0};
static float3 sc56 = {0, 0, 0};
static float3 sc57 = {0, 0, 0};
static float3 sc58 = {0, 0, 0};
static float3 sc59 = {1.0, 1.0, 1.0};
static float sc5a = {1.0};
float dyn_index_vec4_float4_int(in float4 base, in int index)
{
switch (index) {
case (0):
return base[0];
case (1):
return base[1];
case (2):
return base[2];
case (3):
return base[3];
default:
break;
}
if ((index < 0))
{
return base[0];
}
{
return base[3];
}
}
float4 f_LinearTransferOETF_float4(in float4 sbbe)
{
return sbbe;
}
float4 f_linearToOutputTexel_float4(in float4 sbc4)
{
return f_LinearTransferOETF_float4(vec4_ctor(mul(transpose(float3x3(1.0, 0.0, -0.0, -0.0, 1.0, -0.0, -0.0, 0.0, 1.0)), sbc4.xyz), sbc4.w));
}
float f_pow2(const float sbcf)
{
return (sbcf * sbcf);
}
float f_pow4(const float sbd5)
{
float sbd6 = (sbd5 * sbd5);
return (sbd6 * sbd6);
}
float3 f_transformNormalByInverseViewMatrix(in float3 sbea, in float4x4 sbeb)
{
return normalize(mul(vec4_ctor(sbea, 0.0), transpose(sbeb)).xyz);
}
float3 f_transformDirectionByInverseViewMatrix(in float3 sbed, in float4x4 sbee)
{
return normalize(mul(vec4_ctor(sbed, 0.0), transpose(sbee)).xyz);
}
float3 f_BRDF_Lambert(const float3 sbf6)
{
return (0.318309873 * sbf6);
}
float3 f_F_Schlick(const float3 sbf8, const float sbf9, const float sbfa)
{
float sbfb = exp2((((-5.55472994 * sbfa) - 6.98316002) * sbfa));
return ((sbf8 * (1.0 - sbfb)) + (sbf9 * sbfb));
}
float f_roughnessToMip(const float sc0a)
{
float sc0b = clamp(sc0a, 0.0, 1.0);
return ((5.0 * sc0b) * (2.0 - sc0b));
}
float3 f_getIBLIrradiance(const float3 sc0d)
{
float3 sc0e = f_transformNormalByInverseViewMatrix(sc0d, _uviewMatrix);
float4 sc0f = gl_textureCubeLod(_uenvMap, mul(transpose(_uenvMapRotation), sc0e), 5.0);
return ((3.14159274 * sc0f.xyz) * _uenvMapIntensity);
}
float3 f_getIBLRadiance(const float3 sc11, const float3 sc12, const float sc13)
{
float3 sc14 = reflect((-sc11), sc12);
(sc14 = normalize(lerp(sc14, sc12, f_pow4(sc13))));
(sc14 = f_transformDirectionByInverseViewMatrix(sc14, _uviewMatrix));
float4 sc15 = gl_textureCubeLod(_uenvMap, mul(transpose(_uenvMapRotation), sc14), f_roughnessToMip(sc13));
return (sc15.xyz * _uenvMapIntensity);
}
float3 f_getAmbientLightIrradiance(const float3 sc1d)
{
float3 sc1e = sc1d;
return sc1e;
}
void f_getSunLightInfo__sSunLight_0__sIncidentLight_0(const _sSunLight_0 sc2b, inout _sIncidentLight_0 sc2c)
{
(sc2c._ucolor = sc2b._ucolor);
(sc2c._udirection = sc2b._udirection);
(sc2c._uvisible = true);
}
float3 f_getHemisphereLightIrradiance__sHemisphereLight_0(const _sHemisphereLight_0 sc30, const float3 sc31)
{
float sc32 = dot(sc31, sc30._udirection);
float sc33 = ((0.5 * sc32) + 0.5);
float3 sc34 = lerp(sc30._ugroundColor, sc30._uskyColor, sc33);
return sc34;
}
float3 f_getHemisphereLightRadiance__sHemisphereLight_0(const _sHemisphereLight_0 sc36, const float3 sc37, const float sc38)
{
float sc39 = f_pow2(sc38);
float sc3a = ((2.0 * sc39) / (1.0 + sc39));
float sc3b = dot(sc37, sc36._udirection);
float sc3c = (0.5 * length(vec2_ctor(ddx(sc3b), ddy(sc3b))));
float sc3d = (f_pow2(sc3a) * (1.0 - f_pow2(sc3b)));
float sc3e = sqrt((f_pow2((sc3b + sc3c)) + sc3d));
float sc3f = sqrt((f_pow2((sc3b - sc3c)) + sc3d));
float sc40 = clamp(((sc3b / max((sc3e + sc3f), 0.000199999995)) + 0.5), 0.0, 1.0);
return (lerp(sc36._ugroundColor, sc36._uskyColor, sc40) * 0.318309873);
}
float3 f_getIndirectLightRadiance(const float3 sc42, const float3 sc43, const float sc44)
{
float3 sc45 = (f_getAmbientLightIrradiance(_uambientLightColor) * 0.318309873);
float3 sc46 = normalize(lerp(sc42, sc43, f_pow4(sc44)));
(sc45 += f_getHemisphereLightRadiance__sHemisphereLight_0(_uhemisphereLights[0], sc46, sc44));
return sc45;
}
float4 f_luDonde(in float3 sc4a, in float3 sc4b)
{
float2 sc4c = (((sc4a.xz + (sc4b.xz * 0.0599999987)) - _uuLuz._um.xy) * _uuLuz._um.z);
bool sdd1 = ((dot(_uuLuz._upl.xyz, sc4a) + _uuLuz._upl.w) < 0.0);
if ((!sdd1))
{
(sdd1 = (sc4c.x < 0.0));
}
bool sdd0 = sdd1;
if ((!sdd0))
{
(sdd0 = (sc4c.y < 0.0));
}
bool sdcf = sdd0;
if ((!sdcf))
{
(sdcf = (sc4c.x >= _uuLuz._uk.x));
}
bool sdce = sdcf;
if ((!sdce))
{
(sdce = (sc4c.y >= _uuLuz._uk.y));
}
if (sdce)
{
return float4(0.0, 0.0, 0.0, 0.0);
}
int2 sc4d = ivec2_ctor(sc4c);
int2 sc4e = (sc4d / 64);
float4 sc4f = gl_texture2DFetch(extractedSampler_2, sc4e, 0);
float sc50 = (sc4a.y + (sc4b.y * 0.0500000007));
{ for(int sc51 = {0}; (sc51 < 4); (sc51++))
{
float sc52 = dyn_index_vec4_float4_int(sc4f, int_ctor(clamp(float_ctor_int(sc51), 0.0, 3.0)));
if ((sc52 < 0.5))
{
break;
}
float4 sc53 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, int_ctor(sc52)), 0);
bool sdd2 = (sc50 > sc53.x);
if (sdd2)
{
(sdd2 = (sc50 < sc53.y));
}
if (sdd2)
{
float4 sc54 = gl_texture2DFetch(extractedSampler_2, ((ivec2_ctor(sc53.zw) + sc4d) - (sc4e * 64)), 0);
if ((sc54.x > 0.5))
{
return sc54;
}
}
}
}
return float4(0.0, 0.0, 0.0, 0.0);
}
void f_luLeer_int(in int sc5c, in float3 sc5d, in float3 sc5e)
{
float4 sc5f = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, sc5c), 0);
float4 sc60 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(1, sc5c), 0);
float4 sc61 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, sc5c), 0);
float4 sc62 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(3, sc5c), 0);
float3 sc63 = (sc5d + (sc5e * sc62.w));
float3 sc64 = ((clamp((vec3_ctor((((sc63.x * sc5f.x) + (sc63.z * sc5f.y)) - sc5f.z), (((sc63.z * sc5f.x) - (sc63.x * sc5f.y)) - sc5f.w), (sc63.y - sc60.w)) * sc60.xyz), float3(0.0, 0.0, 0.0), (sc61.xyz - 1.0)) + 0.5) + sc62.xyz);
float3 sc65 = (1.0 / vec3_ctor_int3(gl_texture3DSize(extractedSampler_0, 0)));
(sc64 *= sc65);
float sc66 = (sc61.z * sc65.z);
float4 sc67 = gl_texture3DLod(extractedSampler_0, sc64, 0.0);
float4 sc68 = gl_texture3DLod(extractedSampler_0, (sc64 + vec3_ctor(0.0, 0.0, sc66)), 0.0);
float4 sc69 = gl_texture3DLod(extractedSampler_0, (sc64 + vec3_ctor(0.0, 0.0, (2.0 * sc66))), 0.0);
(sc55 = sc67.xyz);
(sc56 = vec3_ctor(sc67.w, sc68.xy));
(sc57 = vec3_ctor(sc68.zw, sc69.x));
(sc58 = sc69.yzw);
}
float3 f_luRecibe(in float3 sc6b)
{
float3 sc6d = (((sc55 + (sc56 * sc6b.x)) + (sc57 * sc6b.y)) + (sc58 * sc6b.z));
float3 sc6e = vec3_ctor(dot(sc56, float3(0.212599993, 0.715200007, 0.0722000003)), dot(sc57, float3(0.212599993, 0.715200007, 0.0722000003)), dot(sc58, float3(0.212599993, 0.715200007, 0.0722000003)));
float sc6f = length(sc6e);
if ((sc6f > 9.99999975e-06))
{
(sc6e /= sc6f);
float3 sc70 = min(((abs((((sc56 * sc6e.x) + (sc57 * sc6e.y)) + (sc58 * sc6e.z))) / max(sc55, float3(9.99999975e-06, 9.99999975e-06, 9.99999975e-06))) * 0.866024971), float3(1.73204994, 1.73204994, 1.73204994));
float sc71 = dot(sc6e, sc6b);
(sc6d += (((0.279509008 * sc55) * ((0.0799999982 * sc70) + ((0.600000024 * sc70) * sc70))) * (((3.0 * sc71) * sc71) - 1.0)));
}
return max(sc6d, float3(0.0, 0.0, 0.0));
}
float4 f_luMapa_float4(in float4 sc73, in float3 sc74, in float3 sc75)
{
int sc76 = int_ctor(sc73.x);
float2 sc77 = {0, 0};
float2 sc78 = {0, 0};
float2 sc79 = {0, 0};
if ((abs(sc75.y) > 0.899999976))
{
float4 sc7b = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, sc76), 0);
int sdd3 = {0};
if ((sc75.y > 0.0))
{
(sdd3 = 4);
}
else
{
(sdd3 = 5);
}
float4 sc7c = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(sdd3, sc76), 0);
float4 sc7d = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(6, sc76), 0);
bool sdd4 = (sc7c.z <= 0.0);
if ((!sdd4))
{
float sdd5 = {0};
if ((sc75.y > 0.0))
{
(sdd5 = 0.0299999993);
}
else
{
(sdd5 = 0.0450000018);
}
(sdd4 = (abs((sc74.y - sc7c.w)) > sdd5));
}
if (sdd4)
{
return float4(0.0, 0.0, 0.0, 0.0);
}
(sc77 = ((vec2_ctor(((sc74.x * sc7b.x) + (sc74.z * sc7b.y)), ((sc74.z * sc7b.x) - (sc74.x * sc7b.y))) - sc7d.zw) * sc7c.z));
(sc78 = sc7d.xy);
(sc79 = sc7c.xy);
}
else
{
bool sc7e = {false};
{ for(int sc7f = {1}; (sc7f < 4); (sc7f++))
{
int sc80 = int_ctor(dyn_index_vec4_float4_int(sc73, int_ctor(clamp(float_ctor_int(sc7f), 0.0, 3.0))));
if ((sc80 < 1))
{
break;
}
float4 sc81 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(1, sc80), 0);
if ((dot(sc75.xz, sc81.xy) < 0.970000029))
{
continue;
}
float4 sc82 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, sc80), 0);
float2 sc83 = (sc74.xz - sc82.xy);
if ((abs(dot(sc83, sc81.xy)) > 0.0450000018))
{
continue;
}
float sc84 = dot(sc83, sc82.zw);
float4 sc85 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, sc80), 0);
bool sdd8 = (sc84 < -0.119999997);
if ((!sdd8))
{
(sdd8 = (sc84 > (sc85.w + 0.119999997)));
}
bool sdd7 = sdd8;
if ((!sdd7))
{
(sdd7 = (sc74.y < (sc81.z - 0.100000001)));
}
bool sdd6 = sdd7;
if ((!sdd6))
{
(sdd6 = (sc74.y > (sc81.w + 0.100000001)));
}
if (sdd6)
{
continue;
}
(sc77 = (vec2_ctor(sc84, (sc74.y - sc81.z)) * sc85.z));
(sc78 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(3, sc80), 0).xy);
(sc79 = sc85.xy);
(sc7e = true);
break;
}
}
if ((!sc7e))
{
return float4(0.0, 0.0, 0.0, 0.0);
}
}
{
float2 sc86 = (sc77 - 0.5);
float2 sc87 = frac(sc86);
float2 sc88 = (sc86 - sc87);
float2 sc89 = (sc87 * sc87);
float2 sc8a = (sc89 * sc87);
float2 sc8b = ((((1.0 - (3.0 * sc87)) + (3.0 * sc89)) - sc8a) / 6.0);
float2 sc8c = ((((3.0 * sc8a) - (6.0 * sc89)) + 4.0) / 6.0);
float2 sc8d = (sc8b + sc8c);
float2 sc8e = ((sc88 - 0.5) + (sc8c / sc8d));
float2 sc8f = ((sc88 + 1.5) + ((sc8a / 6.0) / (1.0 - sc8d)));
float2 sc90 = (1.0 / vec2_ctor_int2(gl_texture2DSize(extractedSampler_3, 0)));
(sc8e = ((clamp(sc8e, float2(0.5, 0.5), (sc78 - 0.5)) + sc79) * sc90));
(sc8f = ((clamp(sc8f, float2(0.5, 0.5), (sc78 - 0.5)) + sc79) * sc90));
return lerp(lerp(gl_texture2DLod(extractedSampler_3, sc8f, 0.0), gl_texture2DLod(extractedSampler_3, vec2_ctor(sc8e.x, sc8f.y), 0.0), sc8d.x), lerp(gl_texture2DLod(extractedSampler_3, vec2_ctor(sc8f.x, sc8e.y), 0.0), gl_texture2DLod(extractedSampler_3, sc8e, 0.0), sc8d.x), sc8d.y);
}
}
float3 f_luRefleja_int(in int sc92, in float3 sc93, in float3 sc94, in float sc95, in float sc96)
{
float3 sc97 = max(((sc55 * 0.318300009) + ((((sc56 * sc94.x) + (sc57 * sc94.y)) + (sc58 * sc94.z)) * 0.477499992)), (sc55 * 0.0399999991));
bool sdd9 = (_uuLuz._uk.w > 0.0);
if (sdd9)
{
(sdd9 = (sc92 == int_ctor(_uuLuz._uk.z)));
}
if (sdd9)
{
float4 sc98 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, sc92), 0);
float3 sc99 = vec3_ctor(((sc93.x * sc98.x) + (sc93.z * sc98.y)), sc93.y, ((sc93.z * sc98.x) - (sc93.x * sc98.y)));
float3 sc9a = vec3_ctor(((sc94.x * sc98.x) + (sc94.z * sc98.y)), sc94.y, ((sc94.z * sc98.x) - (sc94.x * sc98.y)));
(sc9a += (vec3_ctor((sc9a == float3(0.0, 0.0, 0.0))) * 9.99999975e-06));
float3 sc9b = max(((_uuLuz._uc0.xyz - sc99) / sc9a), ((_uuLuz._uc1.xyz - sc99) / sc9a));
float sc9c = min(min(sc9b.x, sc9b.y), sc9b.z);
float3 sc9d = ((sc99 + (sc9a * max(sc9c, 0.0))) - _uuLuz._uc2.xyz);
(sc9d = vec3_ctor(((sc9d.x * sc98.x) - (sc9d.z * sc98.y)), sc9d.y, ((sc9d.x * sc98.y) + (sc9d.z * sc98.x))));
float sc9e = (1.0 - sc95);
float3 sc9f = {0, 0, 0};
(sc9f = gl_textureCubeLod(extractedSampler_4, sc9d, (_uuLuz._uc2.w * (1.0 - (sc9e * sc9e)))).xyz);
(sc97 = lerp(sc97, sc9f, _uuLuz._uk.w));
}
return sc97;
}
float3 f_luFarol(in float3 sca1, in float3 sca2)
{
float3 sca3 = vec3_ctor(((sca1.xz - _uuLuz._uf0.xy) * _uuLuz._uf0.z), (0.5 + (sqrt(clamp((sca1.y * _uuLuz._uf0.w), 0.0, 1.0)) * (_uuLuz._uf1.z - 1.0))));
float3 sca4 = (1.0 / vec3_ctor(_uuLuz._uf1.xy, (_uuLuz._uf1.z * 2.0)));
bool sdda = any((sca3.xy < float2(0.5, 0.5)));
if ((!sdda))
{
(sdda = any((sca3.xy > (_uuLuz._uf1.xy - 0.5))));
}
if (sdda)
{
return float3(0.0, 0.0, 0.0);
}
float3 sca5 = gl_texture3DLod(extractedSampler_5, (sca3 * sca4), 0.0).xyz;
float3 sca6 = gl_texture3DLod(extractedSampler_5, ((sca3 + vec3_ctor(0.0, 0.0, _uuLuz._uf1.z)) * sca4), 0.0).xyz;
return (sca5 * (max(dot(sca2, sca6), 0.0) + ((1.0 - length(sca6)) * 0.0500000007)));
}
float f_V_GGX_SmithCorrelated(const float scb6, const float scb7, const float scb8)
{
float scb9 = f_pow2(scb6);
float scba = (scb7 * sqrt((scb9 + ((1.0 - scb9) * f_pow2(scb8)))));
float scbb = (scb8 * sqrt((scb9 + ((1.0 - scb9) * f_pow2(scb7)))));
return (0.5 / max((scba + scbb), 9.99999997e-07));
}
float f_D_GGX(const float scbd, const float scbe)
{
float scbf = f_pow2(scbd);
float scc0 = ((f_pow2(scbe) * (scbf - 1.0)) + 1.0);
return ((0.318309873 * scbf) / f_pow2(scc0));
}
float3 f_BRDF_GGX__sPhysicalMaterial_0(const float3 scc2, const float3 scc3, const float3 scc4, const _sPhysicalMaterial_0 scc5)
{
float3 scc6 = scc5._uspecularColorBlended;
float scc7 = scc5._uspecularF90;
float scc8 = max(scc5._uroughness, 0.0450000018);
float scc9 = f_pow2(scc8);
float3 scca = normalize((scc2 + scc3));
float sccb = clamp(dot(scc4, scc2), 0.0, 1.0);
float sccc = clamp(dot(scc4, scc3), 0.0, 1.0);
float sccd = clamp(dot(scc4, scca), 0.0, 1.0);
float scce = clamp(dot(scc3, scca), 0.0, 1.0);
float3 sccf = f_F_Schlick(scc6, scc7, scce);
float scd0 = f_V_GGX_SmithCorrelated(scc9, sccb, sccc);
float scd1 = f_D_GGX(scc9, sccd);
return (sccf * (scd0 * scd1));
}
void f_computeMultiscattering(const float2 sd09, const float3 sd0a, const float sd0b, inout float3 sd0c, inout float3 sd0d)
{
float3 sd0e = sd0a;
float3 sd0f = ((sd0e * sd09.x) + (sd0b * sd09.y));
float sd10 = (sd09.x + sd09.y);
float sd11 = (1.0 - sd10);
float3 sd12 = (sd0e + ((1.0 - sd0e) * 0.0476190001));
float3 sd13 = ((sd0f * sd12) / (1.0 - (sd11 * sd12)));
(sd0c += sd0f);
(sd0d += (sd13 * sd11));
}
void f_RE_Direct_Physical__sIncidentLight_0__sPhysicalMaterial_0__sReflectedLight_0(const _sIncidentLight_0 sd15, const float3 sd16, const float3 sd17, const float3 sd18, const float3 sd19, const _sPhysicalMaterial_0 sd1a, inout _sReflectedLight_0 sd1b)
{
float sd1c = clamp(dot(sd17, sd15._udirection), 0.0, 1.0);
float3 sd1d = (sd1c * sd15._ucolor);
float3 sd1e = f_BRDF_GGX__sPhysicalMaterial_0(sd15._udirection, sd18, sd17, sd1a);
(sd1b._udirectSpecular += ((sd1d * sd1e) * sd1a._umultiScatteringCompensation));
float3 sd1f = normalize((sd15._udirection + sd18));
float sd20 = clamp(dot(sd18, sd1f), 0.0, 1.0);
float3 sd21 = f_F_Schlick(sd1a._uspecularColor, sd1a._uspecularF90, sd20);
float3 sd22 = f_BRDF_Lambert(sd1a._udiffuseContribution);
(sd1b._udirectDiffuse += ((sd1d * sd22) * (1.0 - sd21)));
}
void f_RE_IndirectDiffuse_Physical__sPhysicalMaterial_0__sReflectedLight_0(const float3 sd24, const float3 sd25, const float3 sd26, const float3 sd27, const float3 sd28, const _sPhysicalMaterial_0 sd29, inout _sReflectedLight_0 sd2a)
{
float3 sd2b = {0.0, 0.0, 0.0};
float3 sd2c = {0.0, 0.0, 0.0};
f_computeMultiscattering(sd29._udfg, sd29._uspecularColor, sd29._uspecularF90, sd2b, sd2c);
float3 sd2d = ((sd24 * f_BRDF_Lambert(sd29._udiffuseContribution)) * ((1.0 - sd2b) - sd2c));
(sd2a._uindirectDiffuse += sd2d);
}
void f_RE_IndirectSpecular_Physical__sPhysicalMaterial_0__sReflectedLight_0(const float3 sd2f, const float3 sd30, const float3 sd31, const float3 sd32, const float3 sd33, const float3 sd34, const _sPhysicalMaterial_0 sd35, inout _sReflectedLight_0 sd36)
{
float3 sd37 = {0.0, 0.0, 0.0};
float3 sd38 = {0.0, 0.0, 0.0};
float3 sd39 = {0.0, 0.0, 0.0};
float3 sd3a = {0.0, 0.0, 0.0};
f_computeMultiscattering(sd35._udfg, sd35._uspecularColor, sd35._uspecularF90, sd37, sd38);
f_computeMultiscattering(sd35._udfg, sd35._udiffuseColor, sd35._uspecularF90, sd39, sd3a);
float3 sd3b = lerp(sd37, sd39, sd35._umetalness);
float3 sd3c = lerp(sd38, sd3a, sd35._umetalness);
float3 sd3d = (sd2f * (sd3b + sd3c));
(sd36._uindirectSpecular += sd3d);
}
float f_luPCF(const uint sd66, in float2 sd67, in float sd68, in float2 sd69, in float2 sd6a)
{
float2 sd6b = (sd67 * sd69);
float2 sd6c = floor((sd6b + 0.5));
float2 sd6d = ((sd6b + 0.5) - sd6c);
float2 sd6e = (4.0 - (3.0 * sd6d));
float2 sd6f = (1.0 + (3.0 * sd6d));
float2 sd70 = (((3.0 - (2.0 * sd6d)) / sd6e) - 2.0);
float2 sd71 = ((3.0 + sd6d) / 7.0);
float2 sd72 = ((sd6d / sd6f) + 2.0);
(sd6c -= 0.5);
float2 sd73 = (1.0 / sd69);
float2 sd74 = (sd70 * sd6a);
float2 sd75 = (sd71 * sd6a);
float2 sd76 = (sd72 * sd6a);
(sd68 -= dot(sd6d, sd6a));
return (((((((((((sd6e.x * sd6e.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + sd70) * sd73), ((sd68 + sd74.x) + sd74.y)))) + ((7.0 * sd6e.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd71.x, sd70.y)) * sd73), ((sd68 + sd75.x) + sd74.y))))) + ((sd6f.x * sd6e.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd72.x, sd70.y)) * sd73), ((sd68 + sd76.x) + sd74.y))))) + ((sd6e.x * 7.0) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd70.x, sd71.y)) * sd73), ((sd68 + sd74.x) + sd75.y))))) + (49.0 * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + sd71) * sd73), ((sd68 + sd75.x) + sd75.y))))) + ((sd6f.x * 7.0) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd72.x, sd71.y)) * sd73), ((sd68 + sd76.x) + sd75.y))))) + ((sd6e.x * sd6f.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd70.x, sd72.y)) * sd73), ((sd68 + sd74.x) + sd76.y))))) + ((7.0 * sd6f.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + vec2_ctor(sd71.x, sd72.y)) * sd73), ((sd68 + sd75.x) + sd76.y))))) + ((sd6f.x * sd6f.y) * gl_texture2D_comparison(sd66, vec3_ctor(((sd6c + sd72) * sd73), ((sd68 + sd76.x) + sd76.y))))) / 144.0);
}
float f_luPCFLod0(const uint sd66, in float2 sd67, in float sd68, in float2 sd69, in float2 sd6a)
{
float2 sd6b = (sd67 * sd69);
float2 sd6c = floor((sd6b + 0.5));
float2 sd6d = ((sd6b + 0.5) - sd6c);
float2 sd6e = (4.0 - (3.0 * sd6d));
float2 sd6f = (1.0 + (3.0 * sd6d));
float2 sd70 = (((3.0 - (2.0 * sd6d)) / sd6e) - 2.0);
float2 sd71 = ((3.0 + sd6d) / 7.0);
float2 sd72 = ((sd6d / sd6f) + 2.0);
(sd6c -= 0.5);
float2 sd73 = (1.0 / sd69);
float2 sd74 = (sd70 * sd6a);
float2 sd75 = (sd71 * sd6a);
float2 sd76 = (sd72 * sd6a);
(sd68 -= dot(sd6d, sd6a));
return (((((((((((sd6e.x * sd6e.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + sd70) * sd73), ((sd68 + sd74.x) + sd74.y)))) + ((7.0 * sd6e.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd71.x, sd70.y)) * sd73), ((sd68 + sd75.x) + sd74.y))))) + ((sd6f.x * sd6e.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd72.x, sd70.y)) * sd73), ((sd68 + sd76.x) + sd74.y))))) + ((sd6e.x * 7.0) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd70.x, sd71.y)) * sd73), ((sd68 + sd74.x) + sd75.y))))) + (49.0 * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + sd71) * sd73), ((sd68 + sd75.x) + sd75.y))))) + ((sd6f.x * 7.0) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd72.x, sd71.y)) * sd73), ((sd68 + sd76.x) + sd75.y))))) + ((sd6e.x * sd6f.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd70.x, sd72.y)) * sd73), ((sd68 + sd74.x) + sd76.y))))) + ((7.0 * sd6f.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + vec2_ctor(sd71.x, sd72.y)) * sd73), ((sd68 + sd75.x) + sd76.y))))) + ((sd6f.x * sd6f.y) * gl_texture2D_comparisonLod0(sd66, vec3_ctor(((sd6c + sd72) * sd73), ((sd68 + sd76.x) + sd76.y))))) / 144.0);
}
float f_luPCF4(const uint sd78, in float2 sd79, in float sd7a, in float2 sd7b, in float2 sd7c)
{
float2 sd7d = (sd79 * sd7b);
float2 sd7e = floor((sd7d + 0.5));
float2 sd7f = ((sd7d + 0.5) - sd7e);
float2 sd80 = (3.0 - (2.0 * sd7f));
float2 sd81 = (1.0 + (2.0 * sd7f));
float2 sd82 = (((2.0 - sd7f) / sd80) - 1.0);
float2 sd83 = ((sd7f / sd81) + 1.0);
(sd7e -= 0.5);
float2 sd84 = (1.0 / sd7b);
float2 sd85 = (sd82 * sd7c);
float2 sd86 = (sd83 * sd7c);
(sd7a -= dot(sd7f, sd7c));
return ((((((sd80.x * sd80.y) * gl_texture2D_comparison(sd78, vec3_ctor(((sd7e + sd82) * sd84), ((sd7a + sd85.x) + sd85.y)))) + ((sd81.x * sd80.y) * gl_texture2D_comparison(sd78, vec3_ctor(((sd7e + vec2_ctor(sd83.x, sd82.y)) * sd84), ((sd7a + sd86.x) + sd85.y))))) + ((sd80.x * sd81.y) * gl_texture2D_comparison(sd78, vec3_ctor(((sd7e + vec2_ctor(sd82.x, sd83.y)) * sd84), ((sd7a + sd85.x) + sd86.y))))) + ((sd81.x * sd81.y) * gl_texture2D_comparison(sd78, vec3_ctor(((sd7e + sd83) * sd84), ((sd7a + sd86.x) + sd86.y))))) / 16.0);
}
float f_luPCF4Lod0(const uint sd78, in float2 sd79, in float sd7a, in float2 sd7b, in float2 sd7c)
{
float2 sd7d = (sd79 * sd7b);
float2 sd7e = floor((sd7d + 0.5));
float2 sd7f = ((sd7d + 0.5) - sd7e);
float2 sd80 = (3.0 - (2.0 * sd7f));
float2 sd81 = (1.0 + (2.0 * sd7f));
float2 sd82 = (((2.0 - sd7f) / sd80) - 1.0);
float2 sd83 = ((sd7f / sd81) + 1.0);
(sd7e -= 0.5);
float2 sd84 = (1.0 / sd7b);
float2 sd85 = (sd82 * sd7c);
float2 sd86 = (sd83 * sd7c);
(sd7a -= dot(sd7f, sd7c));
return ((((((sd80.x * sd80.y) * gl_texture2D_comparisonLod0(sd78, vec3_ctor(((sd7e + sd82) * sd84), ((sd7a + sd85.x) + sd85.y)))) + ((sd81.x * sd80.y) * gl_texture2D_comparisonLod0(sd78, vec3_ctor(((sd7e + vec2_ctor(sd83.x, sd82.y)) * sd84), ((sd7a + sd86.x) + sd85.y))))) + ((sd80.x * sd81.y) * gl_texture2D_comparisonLod0(sd78, vec3_ctor(((sd7e + vec2_ctor(sd82.x, sd83.y)) * sd84), ((sd7a + sd85.x) + sd86.y))))) + ((sd81.x * sd81.y) * gl_texture2D_comparisonLod0(sd78, vec3_ctor(((sd7e + sd83) * sd84), ((sd7a + sd86.x) + sd86.y))))) / 16.0);
}
float f_getSunShadow__sSunLightShadow_0_int(const uint sd88, in _sSunLightShadow_0 sd89, in int sd8a)
{
float3x3 sd8b = transpose(mat3_ctor(_usunShadowMatrix[0]));
float3 sd8c = normalize(_uvSunShadowWorldNormal);
float3 sd8d = (-normalize(sd8b[2]));
float sd8e = {1.0};
float sd8f = {1.0};
float sd90 = dot(sd8c, sd8d);
if ((sd90 < 0.0))
{
(sd8c = (-sd8c));
(sd90 = (-sd90));
}
float2 sd91 = vec2_ctor(dot(sd8c, normalize(sd8b[0])), dot(sd8c, normalize(sd8b[1])));
float sd92 = ((0.800000012 * (abs(sd91.x) + abs(sd91.y))) + 0.200000003);
(sd91 /= max(sd90, 0.150000006));
{LOOP for(int sd93 = {0}; (sd93 < 4); (sd93++))
{
float4 sd94 = _usunShadowCascade[int_ctor(clamp(float_ctor_int(sd93), 0.0, 3.0))];
float4 sd95 = mul(transpose(_usunShadowMatrix[int_ctor(clamp(float_ctor_int(sd93), 0.0, 3.0))]), vec4_ctor((_uvSunShadowWorldPosition.xyz + (sd8c * ((sd94.z * sd92) + 0.00200000009))), 1.0));
float2 sd96 = (abs((((sd95.xy * 2.0) - sd94.xy) - 0.5)) * 2.0);
float sd97 = max(sd96.x, sd96.y);
bool sddb = (sd97 > 0.985000014);
if ((!sddb))
{
(sddb = (sd95.z > 1.0));
}
if (sddb)
{
continue;
}
float2 sd98 = ((sd91 * sd94.z) * length(vec3_ctor(_usunShadowMatrix[int_ctor(clamp(float_ctor_int(sd93), 0.0, 3.0))][0].z, _usunShadowMatrix[int_ctor(clamp(float_ctor_int(sd93), 0.0, 3.0))][1].z, _usunShadowMatrix[int_ctor(clamp(float_ctor_int(sd93), 0.0, 3.0))][2].z)));
float sddc = {0};
if ((sd89._ushadowRadius > 1.5))
{
(sddc = f_luPCFLod0(sd88, sd95.xy, (sd95.z - sd94.w), sd89._ushadowMapSize, sd98));
}
else
{
(sddc = f_luPCF4Lod0(sd88, sd95.xy, (sd95.z - sd94.w), sd89._ushadowMapSize, sd98));
}
float sd99 = sddc;
float sddd = {0};
if ((sd93 < 3))
{
(sddd = smoothstep(0.985000014, 0.879999995, sd97));
}
else
{
(sddd = 1.0);
}
float sd9a = sddd;
if ((sd8f > 0.999000013))
{
(sd8e = 0.0);
}
(sd8e += ((sd99 * sd8f) * sd9a));
(sd8f *= (1.0 - sd9a));
if ((sd8f < 0.00999999978))
{
break;
}
}
}
float sdde = {0};
if ((sd8f < 0.00999999978))
{
(sdde = (sd8e / (1.0 - sd8f)));
}
else
{
float sddf = {0};
if ((sd8f < 0.999000013))
{
(sddf = sd8f);
}
else
{
(sddf = 0.0);
}
(sdde = (sd8e + sddf));
}
return sdde;
}
@@ PIXEL OUTPUT @@

PS_OUTPUT main(@@ PIXEL MAIN PARAMETERS @@){
@@ MAIN PROLOGUE @@
float4 sd9c = vec4_ctor(_udiffuse, _uopacity);
_sReflectedLight_0 sd9d = {0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0};
float3 sd9e = _uemissive;
(sd9c.xyz *= _uvCo);
float sd9f = _uroughness;
(sd9f = _uvRm.x);
float sda0 = _umetalness;
(sda0 = _uvRm.y);
float3 sda2 = normalize(_uvNormal);
float3 sda3 = sda2;
_sPhysicalMaterial_0 sda4 = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(sda4._udiffuseColor = sd9c.xyz);
(sda4._udiffuseContribution = (sd9c.xyz * (1.0 - sda0)));
(sda4._umetalness = sda0);
float3 sda5 = max(abs(ddx(sda3)), abs(ddy(sda3)));
float sda6 = max(max(sda5.x, sda5.y), sda5.z);
(sda4._uroughness = max(sd9f, 0.0450000018));
(sda4._uroughness += sda6);
(sda4._uroughness = min(sda4._uroughness, 1.0));
(sda4._uspecularColor = float3(0.0399999991, 0.0399999991, 0.0399999991));
(sda4._uspecularColorBlended = lerp(sda4._uspecularColor, sd9c.xyz, sda0));
(sda4._uspecularF90 = 1.0);
float3 sda7 = (-_uvViewPosition);
float3 sda8 = sda2;
float3 sde0 = {0, 0, 0};
if (_uisOrthographic)
{
(sde0 = float3(0.0, 0.0, 1.0));
}
else
{
(sde0 = normalize(_uvViewPosition));
}
float3 sda9 = sde0;
float3 sdaa = {0.0, 0.0, 0.0};
float sdab = clamp(dot(sda8, sda9), 0.0, 1.0);
(sda4._udfg = gl_texture2DLod(_udfgLUT, vec2_ctor(sda4._uroughness, sdab), 0.0).xy);
float sdac = (sda4._udfg.x + sda4._udfg.y);
(sda4._umultiScatteringCompensation = (1.0 + (sda4._uspecularColorBlended * ((1.0 / sdac) - 1.0))));
_sIncidentLight_0 sdad = {0, 0, 0, 0, 0, 0, 0};
_sSunLight_0 sdae = {0, 0, 0, 0, 0, 0};
_sSunLightShadow_0 sdaf = {0, 0, 0, 0, 0, 0};
(sdae = _usunLights[0]);
f_getSunLightInfo__sSunLight_0__sIncidentLight_0(sdae, sdad);
(sdaf = _usunLightShadows[0]);
float sde1 = {0};
FLATTEN if ((sdad._uvisible && _ureceiveShadow))
{
(sde1 = f_getSunShadow__sSunLightShadow_0_int(_usunShadowMap[0], sdaf, 0));
}
else
{
(sde1 = 1.0);
}
(sdad._ucolor *= sde1);
f_RE_Direct_Physical__sIncidentLight_0__sPhysicalMaterial_0__sReflectedLight_0(sdad, sda7, sda8, sda9, sdaa, sda4, sd9d);
float3 sdb0 = f_getAmbientLightIrradiance(_uambientLightColor);
(sdb0 += f_getHemisphereLightIrradiance__sHemisphereLight_0(_uhemisphereLights[0], sda8));
float3 sdb1 = sda8;
float3 sdb2 = f_getIndirectLightRadiance(reflect((-sda9), sdb1), sdb1, sda4._uroughness);
float3 sdb3 = {0.0, 0.0, 0.0};
(sdb0 += f_getIBLIrradiance(sda8));
float3 sdb4 = f_getIBLRadiance(sda9, sda8, sda4._uroughness);
(sdb2 += sdb4);
{
float sdb5 = {0.0};
float3 sdb6 = mul((vec4_ctor(sda7, 1.0) - _uviewMatrix[3]), transpose(_uviewMatrix)).xyz;
float3 sdb7 = normalize(mul(vec4_ctor(sda3, 0.0), transpose(_uviewMatrix)).xyz);
float3 sdb8 = normalize(mul(vec4_ctor(sda8, 0.0), transpose(_uviewMatrix)).xyz);
float4 sdb9 = f_luDonde(sdb6, sdb7);
(sc59 = vec3_ctor(_uuLuz._us.x));
if ((sdb9.x > 0.5))
{
float4 sdba = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(7, int_ctor(sdb9.x)), 0);
(sc59 = lerp(float3(1.0, 1.0, 1.0), _uuLuz._us.yzw, sdba.x));
(sd9d._udirectDiffuse *= (1.0 - sdba.y));
(sd9d._udirectSpecular *= (1.0 - sdba.y));
int sdbb = int_ctor(sdb9.x);
f_luLeer_int(sdbb, sdb6, sdb7);
(sdb5 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, sdbb), 0).w);
float3 sdbc = f_luRecibe(sdb8);
float4 sdbd = f_luMapa_float4(sdb9, sdb6, sdb7);
if ((sdbd.w > 0.0))
{
(sdbc = lerp(sdbc, (sdbd.xyz * clamp((sdbc / max(f_luRecibe(sdb7), float3(9.99999975e-05, 9.99999975e-05, 9.99999975e-05))), float3(0.400000006, 0.400000006, 0.400000006), float3(1.79999995, 1.79999995, 1.79999995))), sdbd.w));
float sde2 = {0};
if ((sdb7.y > 0.899999976))
{
(sde2 = 0.150000006);
}
else
{
(sde2 = 0.5);
}
(sc5a = (1.0 - ((sde2 * sdbd.w) * sdb5)));
}
if ((sdb7.y < -0.899999976))
{
(sdbc = (lerp(((sc55 * dot(sdbc, float3(0.212599993, 0.715200007, 0.0722000003))) / max(dot(sc55, float3(0.212599993, 0.715200007, 0.0722000003)), 9.99999975e-06)), sdbc, 0.5) * sdba.w));
}
(sdb0 = lerp(sdb0, (sdbc * sdba.z), sdb5));
float3 sdbf = normalize(lerp(reflect((-sda9), sda8), sda8, f_pow4(sda4._uroughness)));
float sdc0 = {0.0};
(sdb2 = lerp(sdb2, (f_luRefleja_int(sdbb, sdb6, normalize(mul(vec4_ctor(sdbf, 0.0), transpose(_uviewMatrix)).xyz), sda4._uroughness, sdc0) * sdba.z), sdb5));
}
bool sde3 = (_uuLuz._uf1.w > 0.5);
if (sde3)
{
(sde3 = (sdb5 < 0.99000001));
}
if (sde3)
{
(sdb0 += (f_luFarol(sdb6, sdb8) * (1.0 - sdb5)));
}
}
f_RE_IndirectDiffuse_Physical__sPhysicalMaterial_0__sReflectedLight_0(sdb0, sda7, sda8, sda9, sdaa, sda4, sd9d);
f_RE_IndirectSpecular_Physical__sPhysicalMaterial_0__sReflectedLight_0(sdb2, sdb3, sda7, sda8, sda9, sdaa, sda4, sd9d);
float3 sdc1 = (sd9d._udirectDiffuse + sd9d._uindirectDiffuse);
float3 sdc2 = (sd9d._udirectSpecular + sd9d._uindirectSpecular);
float3 sdc3 = ((sdc1 + sdc2) + sd9e);
(sd9c.w = 1.0);
(out_pc_fragColor = vec4_ctor(sdc3, sd9c.w));
(out_pc_fragColor.xyz *= sc59);
{
float3 sdc4 = (sd9d._uindirectDiffuse + (sd9d._uindirectSpecular * 0.600000024));
(out_pc_fragColor.w = lerp(1.0, (clamp((dot(sdc4, float3(0.212599993, 0.715200007, 0.0722000003)) / max(dot(sdc3, float3(0.212599993, 0.715200007, 0.0722000003)), 9.99999975e-05)), 0.0, 1.0) * sc5a), _uuLuz._um.w));
}
(out_pc_fragColor = f_linearToOutputTexel_float4(out_pc_fragColor));
float sdc6 = smoothstep(_ufogNear, _ufogFar, _uvFogDepth);
(out_pc_fragColor.xyz = lerp(out_pc_fragColor.xyz, (_ufogColor * sc59), sdc6));
return generateOutput();
}

// INITIAL HLSL END



// FRAGMENT SHADER END
