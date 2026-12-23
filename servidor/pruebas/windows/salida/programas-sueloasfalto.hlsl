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
struct ss3655_LuzAdentro_0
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
struct rm_ss3655_LuzAdentro_0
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
struct std_ss3655_LuzAdentro_0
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
struct std_rm_ss3655_LuzAdentro_0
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
struct std_fp_ss3655_LuzAdentro_0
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
struct std_rm_fp_ss3655_LuzAdentro_0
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
float4 vec4_ctor(float x0, float x1, float x2, float x3)
{
    return float4(x0, x1, x2, x3);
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
uniform float3 _uuSuA : register(c10);
uniform float3 _uuSuB : register(c11);
uniform float4 _uuSuM : register(c12);
uniform float4 _uuSuJ : register(c13);
uniform float _uuSuP : register(c14);
uniform float _uuNu : register(c15);
uniform float _uenvMapIntensity : register(c16);
uniform float3x3 _uenvMapRotation : register(c17);
uniform float3 _ufogColor : register(c20);
uniform float _ufogNear : register(c21);
uniform float _ufogFar : register(c22);
uniform bool _ureceiveShadow : register(c23);
uniform float3 _uambientLightColor : register(c24);
uniform _sSunLight_0 _usunLights[1] : register(c25);
uniform _sHemisphereLight_0 _uhemisphereLights[1] : register(c27);
uniform float4x4 _usunShadowMatrix[4] : register(c30);
uniform float4 _usunShadowCascade[4] : register(c46);
uniform _sSunLightShadow_0 _usunLightShadows[1] : register(c50);
uniform ss3655_LuzAdentro_0 _uuLuz : register(c52);
static const uint _utSuR = 0;
static const uint _utSuD = 1;
static const uint _udfgLUT = 2;
static const uint extractedSampler_1 = 3;
static const uint extractedSampler_2 = 4;
static const uint extractedSampler_3 = 5;
uniform Texture2D<float4> textures2D[6] : register(t0);
uniform SamplerState samplers2D[6] : register(s0);
static const uint _uenvMap = 6;
static const uint extractedSampler_4 = 7;
static const uint textureIndexOffsetCube = 6;
static const uint samplerIndexOffsetCube = 6;
uniform TextureCube<float4> texturesCube[2] : register(t6);
uniform SamplerState samplersCube[2] : register(s6);
static const uint extractedSampler_0 = 8;
static const uint extractedSampler_5 = 9;
static const uint textureIndexOffset3D = 8;
static const uint samplerIndexOffset3D = 8;
uniform Texture3D<float4> textures3D[2] : register(t8);
uniform SamplerState samplers3D[2] : register(s8);
static const uint _usunShadowMap[1] = {10};
static const uint textureIndexOffset2D_comparison = 10;
static const uint samplerIndexOffset2D_comparison = 10;
uniform Texture2D textures2D_comparison[1] : register(t10);
uniform SamplerComparisonState samplers2D_comparison[1] : register(s10);
#ifdef ANGLE_ENABLE_LOOP_FLATTEN
#define LOOP [loop]
#define FLATTEN [flatten]
#else
#define LOOP
#define FLATTEN
#endif
// Varyings
static  float3 _uvViewPosition = {0, 0, 0};
static  float2 _uvSuW = {0, 0};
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
    SamplerMetadata samplerMetadata[11] : packoffset(c4);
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

float4 gl_texture2D(uint samplerIndex, float2 t)
{
    return textures2D[samplerIndex].Sample(samplers2D[samplerIndex], float2(t.x, t.y));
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
static float2 sc0c = {0.0, 0.0};
static float sc0d = {0.0};
static float3 sc89 = {0, 0, 0};
static float3 sc8a = {0, 0, 0};
static float3 sc8b = {0, 0, 0};
static float3 sc8c = {0, 0, 0};
static float3 sc8d = {1.0, 1.0, 1.0};
static float sc8e = {1.0};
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
float f_paNube(const uint sc1c, in float2 sc1d, in float sc1e)
{
return (1.0 - ((0.170000002 * sc1e) * smoothstep(0.5, 0.74000001, gl_texture2D(sc1c, ((sc1d / 1870.0) + 0.409999996)).z)));
}
float f_suH(in float2 sc26)
{
return frac((sin(dot(sc26, float2(127.099998, 311.700012))) * 43758.5469));
}
float2 f_suCamino(in float2 sc2b, in float2 sc2c, in float sc2d)
{
float2 sc2e = vec2_ctor((-sc2c.y), sc2c.x);
float sc2f = dot(sc2b, sc2c);
float sc30 = dot(sc2b, sc2e);
float sc31 = ((0.0209999997 * sc2f) + 1.29999995);
float sc32 = (((0.0469999984 * sc2f) + (0.0130000003 * sc30)) + 4.0999999);
float sc33 = ((sc30 + (13.0 * sin(sc31))) + (4.5999999 * sin(sc32)));
float sc34 = ((0.273000002 * cos(sc31)) + (0.216199994 * cos(sc32)));
float sc35 = (1.0 + (0.059799999 * cos(sc32)));
(sc33 /= sc2d);
return vec2_ctor((((frac(sc33) - 0.5) * sc2d) / length(vec2_ctor(sc34, sc35))), floor(sc33));
}
float f_suRuedas(in float sc37, in float sc38, in float sc39)
{
return (1.0 - smoothstep((sc39 * 0.550000012), sc39, abs((abs(sc37) - sc38))));
}
float f_roughnessToMip(const float sc3e)
{
float sc3f = clamp(sc3e, 0.0, 1.0);
return ((5.0 * sc3f) * (2.0 - sc3f));
}
float3 f_getIBLIrradiance(const float3 sc41)
{
float3 sc42 = f_transformNormalByInverseViewMatrix(sc41, _uviewMatrix);
float4 sc43 = gl_textureCubeLod(_uenvMap, mul(transpose(_uenvMapRotation), sc42), 5.0);
return ((3.14159274 * sc43.xyz) * _uenvMapIntensity);
}
float3 f_getIBLRadiance(const float3 sc45, const float3 sc46, const float sc47)
{
float3 sc48 = reflect((-sc45), sc46);
(sc48 = normalize(lerp(sc48, sc46, f_pow4(sc47))));
(sc48 = f_transformDirectionByInverseViewMatrix(sc48, _uviewMatrix));
float4 sc49 = gl_textureCubeLod(_uenvMap, mul(transpose(_uenvMapRotation), sc48), f_roughnessToMip(sc47));
return (sc49.xyz * _uenvMapIntensity);
}
float3 f_getAmbientLightIrradiance(const float3 sc51)
{
float3 sc52 = sc51;
return sc52;
}
void f_getSunLightInfo__sSunLight_0__sIncidentLight_0(const _sSunLight_0 sc5f, inout _sIncidentLight_0 sc60)
{
(sc60._ucolor = sc5f._ucolor);
(sc60._udirection = sc5f._udirection);
(sc60._uvisible = true);
}
float3 f_getHemisphereLightIrradiance__sHemisphereLight_0(const _sHemisphereLight_0 sc64, const float3 sc65)
{
float sc66 = dot(sc65, sc64._udirection);
float sc67 = ((0.5 * sc66) + 0.5);
float3 sc68 = lerp(sc64._ugroundColor, sc64._uskyColor, sc67);
return sc68;
}
float3 f_getHemisphereLightRadiance__sHemisphereLight_0(const _sHemisphereLight_0 sc6a, const float3 sc6b, const float sc6c)
{
float sc6d = f_pow2(sc6c);
float sc6e = ((2.0 * sc6d) / (1.0 + sc6d));
float sc6f = dot(sc6b, sc6a._udirection);
float sc70 = (0.5 * length(vec2_ctor(ddx(sc6f), ddy(sc6f))));
float sc71 = (f_pow2(sc6e) * (1.0 - f_pow2(sc6f)));
float sc72 = sqrt((f_pow2((sc6f + sc70)) + sc71));
float sc73 = sqrt((f_pow2((sc6f - sc70)) + sc71));
float sc74 = clamp(((sc6f / max((sc72 + sc73), 0.000199999995)) + 0.5), 0.0, 1.0);
return (lerp(sc6a._ugroundColor, sc6a._uskyColor, sc74) * 0.318309873);
}
float3 f_getIndirectLightRadiance(const float3 sc76, const float3 sc77, const float sc78)
{
float3 sc79 = (f_getAmbientLightIrradiance(_uambientLightColor) * 0.318309873);
float3 sc7a = normalize(lerp(sc76, sc77, f_pow4(sc78)));
(sc79 += f_getHemisphereLightRadiance__sHemisphereLight_0(_uhemisphereLights[0], sc7a, sc78));
return sc79;
}
float4 f_luDonde(in float3 sc7e, in float3 sc7f)
{
float2 sc80 = (((sc7e.xz + (sc7f.xz * 0.0599999987)) - _uuLuz._um.xy) * _uuLuz._um.z);
bool se30 = ((dot(_uuLuz._upl.xyz, sc7e) + _uuLuz._upl.w) < 0.0);
if ((!se30))
{
(se30 = (sc80.x < 0.0));
}
bool se2f = se30;
if ((!se2f))
{
(se2f = (sc80.y < 0.0));
}
bool se2e = se2f;
if ((!se2e))
{
(se2e = (sc80.x >= _uuLuz._uk.x));
}
bool se2d = se2e;
if ((!se2d))
{
(se2d = (sc80.y >= _uuLuz._uk.y));
}
if (se2d)
{
return float4(0.0, 0.0, 0.0, 0.0);
}
int2 sc81 = ivec2_ctor(sc80);
int2 sc82 = (sc81 / 64);
float4 sc83 = gl_texture2DFetch(extractedSampler_2, sc82, 0);
float sc84 = (sc7e.y + (sc7f.y * 0.0500000007));
{ for(int sc85 = {0}; (sc85 < 4); (sc85++))
{
float sc86 = dyn_index_vec4_float4_int(sc83, int_ctor(clamp(float_ctor_int(sc85), 0.0, 3.0)));
if ((sc86 < 0.5))
{
break;
}
float4 sc87 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, int_ctor(sc86)), 0);
bool se31 = (sc84 > sc87.x);
if (se31)
{
(se31 = (sc84 < sc87.y));
}
if (se31)
{
float4 sc88 = gl_texture2DFetch(extractedSampler_2, ((ivec2_ctor(sc87.zw) + sc81) - (sc82 * 64)), 0);
if ((sc88.x > 0.5))
{
return sc88;
}
}
}
}
return float4(0.0, 0.0, 0.0, 0.0);
}
void f_luLeer_int(in int sc90, in float3 sc91, in float3 sc92)
{
float4 sc93 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, sc90), 0);
float4 sc94 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(1, sc90), 0);
float4 sc95 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, sc90), 0);
float4 sc96 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(3, sc90), 0);
float3 sc97 = (sc91 + (sc92 * sc96.w));
float3 sc98 = ((clamp((vec3_ctor((((sc97.x * sc93.x) + (sc97.z * sc93.y)) - sc93.z), (((sc97.z * sc93.x) - (sc97.x * sc93.y)) - sc93.w), (sc97.y - sc94.w)) * sc94.xyz), float3(0.0, 0.0, 0.0), (sc95.xyz - 1.0)) + 0.5) + sc96.xyz);
float3 sc99 = (1.0 / vec3_ctor_int3(gl_texture3DSize(extractedSampler_0, 0)));
(sc98 *= sc99);
float sc9a = (sc95.z * sc99.z);
float4 sc9b = gl_texture3DLod(extractedSampler_0, sc98, 0.0);
float4 sc9c = gl_texture3DLod(extractedSampler_0, (sc98 + vec3_ctor(0.0, 0.0, sc9a)), 0.0);
float4 sc9d = gl_texture3DLod(extractedSampler_0, (sc98 + vec3_ctor(0.0, 0.0, (2.0 * sc9a))), 0.0);
(sc89 = sc9b.xyz);
(sc8a = vec3_ctor(sc9b.w, sc9c.xy));
(sc8b = vec3_ctor(sc9c.zw, sc9d.x));
(sc8c = sc9d.yzw);
}
float3 f_luRecibe(in float3 sc9f)
{
float3 sca1 = (((sc89 + (sc8a * sc9f.x)) + (sc8b * sc9f.y)) + (sc8c * sc9f.z));
float3 sca2 = vec3_ctor(dot(sc8a, float3(0.212599993, 0.715200007, 0.0722000003)), dot(sc8b, float3(0.212599993, 0.715200007, 0.0722000003)), dot(sc8c, float3(0.212599993, 0.715200007, 0.0722000003)));
float sca3 = length(sca2);
if ((sca3 > 9.99999975e-06))
{
(sca2 /= sca3);
float3 sca4 = min(((abs((((sc8a * sca2.x) + (sc8b * sca2.y)) + (sc8c * sca2.z))) / max(sc89, float3(9.99999975e-06, 9.99999975e-06, 9.99999975e-06))) * 0.866024971), float3(1.73204994, 1.73204994, 1.73204994));
float sca5 = dot(sca2, sc9f);
(sca1 += (((0.279509008 * sc89) * ((0.0799999982 * sca4) + ((0.600000024 * sca4) * sca4))) * (((3.0 * sca5) * sca5) - 1.0)));
}
return max(sca1, float3(0.0, 0.0, 0.0));
}
float4 f_luMapa_float4(in float4 sca7, in float3 sca8, in float3 sca9)
{
int scaa = int_ctor(sca7.x);
float2 scab = {0, 0};
float2 scac = {0, 0};
float2 scad = {0, 0};
if ((abs(sca9.y) > 0.899999976))
{
float4 scaf = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, scaa), 0);
int se32 = {0};
if ((sca9.y > 0.0))
{
(se32 = 4);
}
else
{
(se32 = 5);
}
float4 scb0 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(se32, scaa), 0);
float4 scb1 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(6, scaa), 0);
bool se33 = (scb0.z <= 0.0);
if ((!se33))
{
float se34 = {0};
if ((sca9.y > 0.0))
{
(se34 = 0.0299999993);
}
else
{
(se34 = 0.0450000018);
}
(se33 = (abs((sca8.y - scb0.w)) > se34));
}
if (se33)
{
return float4(0.0, 0.0, 0.0, 0.0);
}
(scab = ((vec2_ctor(((sca8.x * scaf.x) + (sca8.z * scaf.y)), ((sca8.z * scaf.x) - (sca8.x * scaf.y))) - scb1.zw) * scb0.z));
(scac = scb1.xy);
(scad = scb0.xy);
}
else
{
bool scb2 = {false};
{ for(int scb3 = {1}; (scb3 < 4); (scb3++))
{
int scb4 = int_ctor(dyn_index_vec4_float4_int(sca7, int_ctor(clamp(float_ctor_int(scb3), 0.0, 3.0))));
if ((scb4 < 1))
{
break;
}
float4 scb5 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(1, scb4), 0);
if ((dot(sca9.xz, scb5.xy) < 0.970000029))
{
continue;
}
float4 scb6 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, scb4), 0);
float2 scb7 = (sca8.xz - scb6.xy);
if ((abs(dot(scb7, scb5.xy)) > 0.0450000018))
{
continue;
}
float scb8 = dot(scb7, scb6.zw);
float4 scb9 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, scb4), 0);
bool se37 = (scb8 < -0.119999997);
if ((!se37))
{
(se37 = (scb8 > (scb9.w + 0.119999997)));
}
bool se36 = se37;
if ((!se36))
{
(se36 = (sca8.y < (scb5.z - 0.100000001)));
}
bool se35 = se36;
if ((!se35))
{
(se35 = (sca8.y > (scb5.w + 0.100000001)));
}
if (se35)
{
continue;
}
(scab = (vec2_ctor(scb8, (sca8.y - scb5.z)) * scb9.z));
(scac = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(3, scb4), 0).xy);
(scad = scb9.xy);
(scb2 = true);
break;
}
}
if ((!scb2))
{
return float4(0.0, 0.0, 0.0, 0.0);
}
}
{
float2 scba = (scab - 0.5);
float2 scbb = frac(scba);
float2 scbc = (scba - scbb);
float2 scbd = (scbb * scbb);
float2 scbe = (scbd * scbb);
float2 scbf = ((((1.0 - (3.0 * scbb)) + (3.0 * scbd)) - scbe) / 6.0);
float2 scc0 = ((((3.0 * scbe) - (6.0 * scbd)) + 4.0) / 6.0);
float2 scc1 = (scbf + scc0);
float2 scc2 = ((scbc - 0.5) + (scc0 / scc1));
float2 scc3 = ((scbc + 1.5) + ((scbe / 6.0) / (1.0 - scc1)));
float2 scc4 = (1.0 / vec2_ctor_int2(gl_texture2DSize(extractedSampler_3, 0)));
(scc2 = ((clamp(scc2, float2(0.5, 0.5), (scac - 0.5)) + scad) * scc4));
(scc3 = ((clamp(scc3, float2(0.5, 0.5), (scac - 0.5)) + scad) * scc4));
return lerp(lerp(gl_texture2DLod(extractedSampler_3, scc3, 0.0), gl_texture2DLod(extractedSampler_3, vec2_ctor(scc2.x, scc3.y), 0.0), scc1.x), lerp(gl_texture2DLod(extractedSampler_3, vec2_ctor(scc3.x, scc2.y), 0.0), gl_texture2DLod(extractedSampler_3, scc2, 0.0), scc1.x), scc1.y);
}
}
float3 f_luRefleja_int(in int scc6, in float3 scc7, in float3 scc8, in float scc9, in float scca)
{
float3 sccb = max(((sc89 * 0.318300009) + ((((sc8a * scc8.x) + (sc8b * scc8.y)) + (sc8c * scc8.z)) * 0.477499992)), (sc89 * 0.0399999991));
bool se38 = (_uuLuz._uk.w > 0.0);
if (se38)
{
(se38 = (scc6 == int_ctor(_uuLuz._uk.z)));
}
if (se38)
{
float4 sccc = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(0, scc6), 0);
float3 sccd = vec3_ctor(((scc7.x * sccc.x) + (scc7.z * sccc.y)), scc7.y, ((scc7.z * sccc.x) - (scc7.x * sccc.y)));
float3 scce = vec3_ctor(((scc8.x * sccc.x) + (scc8.z * sccc.y)), scc8.y, ((scc8.z * sccc.x) - (scc8.x * sccc.y)));
(scce += (vec3_ctor((scce == float3(0.0, 0.0, 0.0))) * 9.99999975e-06));
float3 sccf = max(((_uuLuz._uc0.xyz - sccd) / scce), ((_uuLuz._uc1.xyz - sccd) / scce));
float scd0 = min(min(sccf.x, sccf.y), sccf.z);
float3 scd1 = ((sccd + (scce * max(scd0, 0.0))) - _uuLuz._uc2.xyz);
(scd1 = vec3_ctor(((scd1.x * sccc.x) - (scd1.z * sccc.y)), scd1.y, ((scd1.x * sccc.y) + (scd1.z * sccc.x))));
float scd2 = (1.0 - scc9);
float3 scd3 = {0, 0, 0};
(scd3 = gl_textureCubeLod(extractedSampler_4, scd1, (_uuLuz._uc2.w * (1.0 - (scd2 * scd2)))).xyz);
(sccb = lerp(sccb, scd3, _uuLuz._uk.w));
}
return sccb;
}
float3 f_luFarol(in float3 scd5, in float3 scd6)
{
float3 scd7 = vec3_ctor(((scd5.xz - _uuLuz._uf0.xy) * _uuLuz._uf0.z), (0.5 + (sqrt(clamp((scd5.y * _uuLuz._uf0.w), 0.0, 1.0)) * (_uuLuz._uf1.z - 1.0))));
float3 scd8 = (1.0 / vec3_ctor(_uuLuz._uf1.xy, (_uuLuz._uf1.z * 2.0)));
bool se39 = any((scd7.xy < float2(0.5, 0.5)));
if ((!se39))
{
(se39 = any((scd7.xy > (_uuLuz._uf1.xy - 0.5))));
}
if (se39)
{
return float3(0.0, 0.0, 0.0);
}
float3 scd9 = gl_texture3DLod(extractedSampler_5, (scd7 * scd8), 0.0).xyz;
float3 scda = gl_texture3DLod(extractedSampler_5, ((scd7 + vec3_ctor(0.0, 0.0, _uuLuz._uf1.z)) * scd8), 0.0).xyz;
return (scd9 * (max(dot(scd6, scda), 0.0) + ((1.0 - length(scda)) * 0.0500000007)));
}
float f_V_GGX_SmithCorrelated(const float scea, const float sceb, const float scec)
{
float sced = f_pow2(scea);
float scee = (sceb * sqrt((sced + ((1.0 - sced) * f_pow2(scec)))));
float scef = (scec * sqrt((sced + ((1.0 - sced) * f_pow2(sceb)))));
return (0.5 / max((scee + scef), 9.99999997e-07));
}
float f_D_GGX(const float scf1, const float scf2)
{
float scf3 = f_pow2(scf1);
float scf4 = ((f_pow2(scf2) * (scf3 - 1.0)) + 1.0);
return ((0.318309873 * scf3) / f_pow2(scf4));
}
float3 f_BRDF_GGX__sPhysicalMaterial_0(const float3 scf6, const float3 scf7, const float3 scf8, const _sPhysicalMaterial_0 scf9)
{
float3 scfa = scf9._uspecularColorBlended;
float scfb = scf9._uspecularF90;
float scfc = max(scf9._uroughness, 0.0450000018);
float scfd = f_pow2(scfc);
float3 scfe = normalize((scf6 + scf7));
float scff = clamp(dot(scf8, scf6), 0.0, 1.0);
float sd00 = clamp(dot(scf8, scf7), 0.0, 1.0);
float sd01 = clamp(dot(scf8, scfe), 0.0, 1.0);
float sd02 = clamp(dot(scf7, scfe), 0.0, 1.0);
float3 sd03 = f_F_Schlick(scfa, scfb, sd02);
float sd04 = f_V_GGX_SmithCorrelated(scfd, scff, sd00);
float sd05 = f_D_GGX(scfd, sd01);
return (sd03 * (sd04 * sd05));
}
void f_computeMultiscattering(const float2 sd3d, const float3 sd3e, const float sd3f, inout float3 sd40, inout float3 sd41)
{
float3 sd42 = sd3e;
float3 sd43 = ((sd42 * sd3d.x) + (sd3f * sd3d.y));
float sd44 = (sd3d.x + sd3d.y);
float sd45 = (1.0 - sd44);
float3 sd46 = (sd42 + ((1.0 - sd42) * 0.0476190001));
float3 sd47 = ((sd43 * sd46) / (1.0 - (sd45 * sd46)));
(sd40 += sd43);
(sd41 += (sd47 * sd45));
}
void f_RE_Direct_Physical__sIncidentLight_0__sPhysicalMaterial_0__sReflectedLight_0(const _sIncidentLight_0 sd49, const float3 sd4a, const float3 sd4b, const float3 sd4c, const float3 sd4d, const _sPhysicalMaterial_0 sd4e, inout _sReflectedLight_0 sd4f)
{
float sd50 = clamp(dot(sd4b, sd49._udirection), 0.0, 1.0);
float3 sd51 = (sd50 * sd49._ucolor);
float3 sd52 = f_BRDF_GGX__sPhysicalMaterial_0(sd49._udirection, sd4c, sd4b, sd4e);
(sd4f._udirectSpecular += ((sd51 * sd52) * sd4e._umultiScatteringCompensation));
float3 sd53 = normalize((sd49._udirection + sd4c));
float sd54 = clamp(dot(sd4c, sd53), 0.0, 1.0);
float3 sd55 = f_F_Schlick(sd4e._uspecularColor, sd4e._uspecularF90, sd54);
float3 sd56 = f_BRDF_Lambert(sd4e._udiffuseContribution);
(sd4f._udirectDiffuse += ((sd51 * sd56) * (1.0 - sd55)));
}
void f_RE_IndirectDiffuse_Physical__sPhysicalMaterial_0__sReflectedLight_0(const float3 sd58, const float3 sd59, const float3 sd5a, const float3 sd5b, const float3 sd5c, const _sPhysicalMaterial_0 sd5d, inout _sReflectedLight_0 sd5e)
{
float3 sd5f = {0.0, 0.0, 0.0};
float3 sd60 = {0.0, 0.0, 0.0};
f_computeMultiscattering(sd5d._udfg, sd5d._uspecularColor, sd5d._uspecularF90, sd5f, sd60);
float3 sd61 = ((sd58 * f_BRDF_Lambert(sd5d._udiffuseContribution)) * ((1.0 - sd5f) - sd60));
(sd5e._uindirectDiffuse += sd61);
}
void f_RE_IndirectSpecular_Physical__sPhysicalMaterial_0__sReflectedLight_0(const float3 sd63, const float3 sd64, const float3 sd65, const float3 sd66, const float3 sd67, const float3 sd68, const _sPhysicalMaterial_0 sd69, inout _sReflectedLight_0 sd6a)
{
float3 sd6b = {0.0, 0.0, 0.0};
float3 sd6c = {0.0, 0.0, 0.0};
float3 sd6d = {0.0, 0.0, 0.0};
float3 sd6e = {0.0, 0.0, 0.0};
f_computeMultiscattering(sd69._udfg, sd69._uspecularColor, sd69._uspecularF90, sd6b, sd6c);
f_computeMultiscattering(sd69._udfg, sd69._udiffuseColor, sd69._uspecularF90, sd6d, sd6e);
float3 sd6f = lerp(sd6b, sd6d, sd69._umetalness);
float3 sd70 = lerp(sd6c, sd6e, sd69._umetalness);
float3 sd71 = (sd63 * (sd6f + sd70));
(sd6a._uindirectSpecular += sd71);
}
float f_luPCF(const uint sd9a, in float2 sd9b, in float sd9c, in float2 sd9d, in float2 sd9e)
{
float2 sd9f = (sd9b * sd9d);
float2 sda0 = floor((sd9f + 0.5));
float2 sda1 = ((sd9f + 0.5) - sda0);
float2 sda2 = (4.0 - (3.0 * sda1));
float2 sda3 = (1.0 + (3.0 * sda1));
float2 sda4 = (((3.0 - (2.0 * sda1)) / sda2) - 2.0);
float2 sda5 = ((3.0 + sda1) / 7.0);
float2 sda6 = ((sda1 / sda3) + 2.0);
(sda0 -= 0.5);
float2 sda7 = (1.0 / sd9d);
float2 sda8 = (sda4 * sd9e);
float2 sda9 = (sda5 * sd9e);
float2 sdaa = (sda6 * sd9e);
(sd9c -= dot(sda1, sd9e));
return (((((((((((sda2.x * sda2.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + sda4) * sda7), ((sd9c + sda8.x) + sda8.y)))) + ((7.0 * sda2.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda5.x, sda4.y)) * sda7), ((sd9c + sda9.x) + sda8.y))))) + ((sda3.x * sda2.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda6.x, sda4.y)) * sda7), ((sd9c + sdaa.x) + sda8.y))))) + ((sda2.x * 7.0) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda4.x, sda5.y)) * sda7), ((sd9c + sda8.x) + sda9.y))))) + (49.0 * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + sda5) * sda7), ((sd9c + sda9.x) + sda9.y))))) + ((sda3.x * 7.0) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda6.x, sda5.y)) * sda7), ((sd9c + sdaa.x) + sda9.y))))) + ((sda2.x * sda3.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda4.x, sda6.y)) * sda7), ((sd9c + sda8.x) + sdaa.y))))) + ((7.0 * sda3.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda5.x, sda6.y)) * sda7), ((sd9c + sda9.x) + sdaa.y))))) + ((sda3.x * sda3.y) * gl_texture2D_comparison(sd9a, vec3_ctor(((sda0 + sda6) * sda7), ((sd9c + sdaa.x) + sdaa.y))))) / 144.0);
}
float f_luPCFLod0(const uint sd9a, in float2 sd9b, in float sd9c, in float2 sd9d, in float2 sd9e)
{
float2 sd9f = (sd9b * sd9d);
float2 sda0 = floor((sd9f + 0.5));
float2 sda1 = ((sd9f + 0.5) - sda0);
float2 sda2 = (4.0 - (3.0 * sda1));
float2 sda3 = (1.0 + (3.0 * sda1));
float2 sda4 = (((3.0 - (2.0 * sda1)) / sda2) - 2.0);
float2 sda5 = ((3.0 + sda1) / 7.0);
float2 sda6 = ((sda1 / sda3) + 2.0);
(sda0 -= 0.5);
float2 sda7 = (1.0 / sd9d);
float2 sda8 = (sda4 * sd9e);
float2 sda9 = (sda5 * sd9e);
float2 sdaa = (sda6 * sd9e);
(sd9c -= dot(sda1, sd9e));
return (((((((((((sda2.x * sda2.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + sda4) * sda7), ((sd9c + sda8.x) + sda8.y)))) + ((7.0 * sda2.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda5.x, sda4.y)) * sda7), ((sd9c + sda9.x) + sda8.y))))) + ((sda3.x * sda2.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda6.x, sda4.y)) * sda7), ((sd9c + sdaa.x) + sda8.y))))) + ((sda2.x * 7.0) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda4.x, sda5.y)) * sda7), ((sd9c + sda8.x) + sda9.y))))) + (49.0 * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + sda5) * sda7), ((sd9c + sda9.x) + sda9.y))))) + ((sda3.x * 7.0) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda6.x, sda5.y)) * sda7), ((sd9c + sdaa.x) + sda9.y))))) + ((sda2.x * sda3.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda4.x, sda6.y)) * sda7), ((sd9c + sda8.x) + sdaa.y))))) + ((7.0 * sda3.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + vec2_ctor(sda5.x, sda6.y)) * sda7), ((sd9c + sda9.x) + sdaa.y))))) + ((sda3.x * sda3.y) * gl_texture2D_comparisonLod0(sd9a, vec3_ctor(((sda0 + sda6) * sda7), ((sd9c + sdaa.x) + sdaa.y))))) / 144.0);
}
float f_luPCF4(const uint sdac, in float2 sdad, in float sdae, in float2 sdaf, in float2 sdb0)
{
float2 sdb1 = (sdad * sdaf);
float2 sdb2 = floor((sdb1 + 0.5));
float2 sdb3 = ((sdb1 + 0.5) - sdb2);
float2 sdb4 = (3.0 - (2.0 * sdb3));
float2 sdb5 = (1.0 + (2.0 * sdb3));
float2 sdb6 = (((2.0 - sdb3) / sdb4) - 1.0);
float2 sdb7 = ((sdb3 / sdb5) + 1.0);
(sdb2 -= 0.5);
float2 sdb8 = (1.0 / sdaf);
float2 sdb9 = (sdb6 * sdb0);
float2 sdba = (sdb7 * sdb0);
(sdae -= dot(sdb3, sdb0));
return ((((((sdb4.x * sdb4.y) * gl_texture2D_comparison(sdac, vec3_ctor(((sdb2 + sdb6) * sdb8), ((sdae + sdb9.x) + sdb9.y)))) + ((sdb5.x * sdb4.y) * gl_texture2D_comparison(sdac, vec3_ctor(((sdb2 + vec2_ctor(sdb7.x, sdb6.y)) * sdb8), ((sdae + sdba.x) + sdb9.y))))) + ((sdb4.x * sdb5.y) * gl_texture2D_comparison(sdac, vec3_ctor(((sdb2 + vec2_ctor(sdb6.x, sdb7.y)) * sdb8), ((sdae + sdb9.x) + sdba.y))))) + ((sdb5.x * sdb5.y) * gl_texture2D_comparison(sdac, vec3_ctor(((sdb2 + sdb7) * sdb8), ((sdae + sdba.x) + sdba.y))))) / 16.0);
}
float f_luPCF4Lod0(const uint sdac, in float2 sdad, in float sdae, in float2 sdaf, in float2 sdb0)
{
float2 sdb1 = (sdad * sdaf);
float2 sdb2 = floor((sdb1 + 0.5));
float2 sdb3 = ((sdb1 + 0.5) - sdb2);
float2 sdb4 = (3.0 - (2.0 * sdb3));
float2 sdb5 = (1.0 + (2.0 * sdb3));
float2 sdb6 = (((2.0 - sdb3) / sdb4) - 1.0);
float2 sdb7 = ((sdb3 / sdb5) + 1.0);
(sdb2 -= 0.5);
float2 sdb8 = (1.0 / sdaf);
float2 sdb9 = (sdb6 * sdb0);
float2 sdba = (sdb7 * sdb0);
(sdae -= dot(sdb3, sdb0));
return ((((((sdb4.x * sdb4.y) * gl_texture2D_comparisonLod0(sdac, vec3_ctor(((sdb2 + sdb6) * sdb8), ((sdae + sdb9.x) + sdb9.y)))) + ((sdb5.x * sdb4.y) * gl_texture2D_comparisonLod0(sdac, vec3_ctor(((sdb2 + vec2_ctor(sdb7.x, sdb6.y)) * sdb8), ((sdae + sdba.x) + sdb9.y))))) + ((sdb4.x * sdb5.y) * gl_texture2D_comparisonLod0(sdac, vec3_ctor(((sdb2 + vec2_ctor(sdb6.x, sdb7.y)) * sdb8), ((sdae + sdb9.x) + sdba.y))))) + ((sdb5.x * sdb5.y) * gl_texture2D_comparisonLod0(sdac, vec3_ctor(((sdb2 + sdb7) * sdb8), ((sdae + sdba.x) + sdba.y))))) / 16.0);
}
float f_getSunShadow__sSunLightShadow_0_int(const uint sdbc, in _sSunLightShadow_0 sdbd, in int sdbe)
{
float3x3 sdbf = transpose(mat3_ctor(_usunShadowMatrix[0]));
float3 sdc0 = normalize(_uvSunShadowWorldNormal);
float3 sdc1 = (-normalize(sdbf[2]));
float sdc2 = {1.0};
float sdc3 = {1.0};
float sdc4 = dot(sdc0, sdc1);
if ((sdc4 < 0.0))
{
(sdc0 = (-sdc0));
(sdc4 = (-sdc4));
}
float2 sdc5 = vec2_ctor(dot(sdc0, normalize(sdbf[0])), dot(sdc0, normalize(sdbf[1])));
float sdc6 = ((0.800000012 * (abs(sdc5.x) + abs(sdc5.y))) + 0.200000003);
(sdc5 /= max(sdc4, 0.150000006));
{LOOP for(int sdc7 = {0}; (sdc7 < 4); (sdc7++))
{
float4 sdc8 = _usunShadowCascade[int_ctor(clamp(float_ctor_int(sdc7), 0.0, 3.0))];
float4 sdc9 = mul(transpose(_usunShadowMatrix[int_ctor(clamp(float_ctor_int(sdc7), 0.0, 3.0))]), vec4_ctor((_uvSunShadowWorldPosition.xyz + (sdc0 * ((sdc8.z * sdc6) + 0.00200000009))), 1.0));
float2 sdca = (abs((((sdc9.xy * 2.0) - sdc8.xy) - 0.5)) * 2.0);
float sdcb = max(sdca.x, sdca.y);
bool se3a = (sdcb > 0.985000014);
if ((!se3a))
{
(se3a = (sdc9.z > 1.0));
}
if (se3a)
{
continue;
}
float2 sdcc = ((sdc5 * sdc8.z) * length(vec3_ctor(_usunShadowMatrix[int_ctor(clamp(float_ctor_int(sdc7), 0.0, 3.0))][0].z, _usunShadowMatrix[int_ctor(clamp(float_ctor_int(sdc7), 0.0, 3.0))][1].z, _usunShadowMatrix[int_ctor(clamp(float_ctor_int(sdc7), 0.0, 3.0))][2].z)));
float se3b = {0};
if ((sdbd._ushadowRadius > 1.5))
{
(se3b = f_luPCFLod0(sdbc, sdc9.xy, (sdc9.z - sdc8.w), sdbd._ushadowMapSize, sdcc));
}
else
{
(se3b = f_luPCF4Lod0(sdbc, sdc9.xy, (sdc9.z - sdc8.w), sdbd._ushadowMapSize, sdcc));
}
float sdcd = se3b;
float se3c = {0};
if ((sdc7 < 3))
{
(se3c = smoothstep(0.985000014, 0.879999995, sdcb));
}
else
{
(se3c = 1.0);
}
float sdce = se3c;
if ((sdc3 > 0.999000013))
{
(sdc2 = 0.0);
}
(sdc2 += ((sdcd * sdc3) * sdce));
(sdc3 *= (1.0 - sdce));
if ((sdc3 < 0.00999999978))
{
break;
}
}
}
float se3d = {0};
if ((sdc3 < 0.00999999978))
{
(se3d = (sdc2 / (1.0 - sdc3)));
}
else
{
float se3e = {0};
if ((sdc3 < 0.999000013))
{
(se3e = sdc3);
}
else
{
(se3e = 0.0);
}
(se3d = (sdc2 + se3e));
}
return se3d;
}
@@ PIXEL OUTPUT @@

PS_OUTPUT main(@@ PIXEL MAIN PARAMETERS @@){
@@ MAIN PROLOGUE @@
float4 sdd0 = vec4_ctor(_udiffuse, _uopacity);
_sReflectedLight_0 sdd1 = {0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0};
float3 sdd2 = _uemissive;
{
float2 sdd3 = _uvSuW;
float2x2 sdd4 = {0.800000012, -0.600000024, 0.600000024, 0.800000012};
float2x2 sdd5 = {0.280000001, 0.959999979, -0.959999979, 0.280000001};
float4 sdd6 = gl_texture2D(_utSuR, (sdd3 / 233.0));
float4 sdd7 = gl_texture2D(_utSuR, (mul(transpose(sdd4), sdd3) / 71.0));
float4 sdd8 = gl_texture2D(_utSuR, (mul(transpose(sdd5), sdd3) / 17.2999992));
float4 sdd9 = gl_texture2D(_utSuR, (mul(transpose(sdd4), sdd3) / 3.70000005));
float2 sdda = ddx(sdd3);
float2 sddb = ddy(sdd3);
float sddc = max(length(sdda), length(sddb));
float sddd = (1.0 - smoothstep(0.00800000038, 0.0500000007, sddc));
float sdde = (1.0 - smoothstep(0.100000001, 0.5, sddc));
(sdd8 = lerp(sdd8, float4(0.5, 0.5, 0.5, 0.5), smoothstep(0.0700000003, 0.25999999, sddc)));
(sdd7 = lerp(sdd7, float4(0.5, 0.5, 0.5, 0.5), smoothstep(0.300000012, 1.10000002, sddc)));
(sdd6 = lerp(sdd6, float4(0.5, 0.5, 0.5, 0.5), smoothstep(1.20000005, 4.0, sddc)));
float sddf = ((sdd6.z * 0.600000024) + (sdd7.z * 0.400000006));
float sde0 = ((sdd7.y * 0.400000006) + (sdd8.y * 0.600000024));
float sde1 = smoothstep(0.300000012, 0.75, ((sddf * 0.550000012) + (sdd8.z * 0.449999988)));
float3 sde2 = lerp(_uuSuA, _uuSuB, (sde1 * 0.699999988));
float sde3 = (((1.0 + (((sddf - 0.5) * 2.0) * _uuSuM.x)) + (((sde0 - 0.5) * 2.0) * _uuSuM.y)) + (((sdd9.x - 0.5) * 2.0) * _uuSuM.z));
float4 sde5 = gl_texture2D(_utSuD, (sdd3 / 1.14999998));
float4 sde6 = gl_texture2D(_utSuD, (mul(transpose(sdd5), sdd3) / 2.64499998));
float sde7 = (lerp(sde5.z, sde6.z, 0.400000006) - 0.5);
float sde8 = smoothstep(0.569999993, 0.720000029, (((sdd7.y * 0.449999988) + (sdd8.z * 0.349999994)) + (sdd9.y * 0.200000003)));
float2 sde9 = (sdd3 + (sdd9.yz * 0.119999997));
float2 sdea = {13.0, 7.0};
{
float2 sdeb = floor((sde9 / sdea));
float2 sdec = ((((sde9 / sdea) - sdeb) - 0.5) * sdea);
float sded = f_suH((sdeb + 3.0));
if ((sded < 0.0549999997))
{
float2 sdee = (sdea * vec2_ctor((0.119999997 + (0.340000004 * f_suH((sdeb + 5.0)))), (0.100000001 + (0.300000012 * f_suH((sdeb + 9.0))))));
float2 sdef = (sdee - abs(sdec));
float sdf0 = min(sdef.x, sdef.y);
float sdf1 = smoothstep(-0.0199999996, 0.0500000007, sdf0);
(sde3 *= (lerp(1.0, 0.800000012, sdf1) * (1.0 - ((0.300000012 * (1.0 - smoothstep(0.0, 0.0900000036, abs(sdf0)))) * sdde))));
(sc0d -= (0.0500000007 * sdf1));
}
float sdf2 = (gl_texture2D(_utSuD, (mul(transpose(sdd4), sdd3) / 10.5)).w * smoothstep(0.600000024, 0.720000029, ((sdd7.y * 0.649999976) + (sdd8.y * 0.349999994))));
(sde3 *= (1.0 - ((0.239999995 * smoothstep(0.150000006, 0.600000024, sdf2)) * sdde)));
(sc0d -= ((0.119999997 * smoothstep(0.300000012, 0.699999988, sdf2)) * sdde));
}
(sde3 += (((sde7 * _uuSuP) * sdde) * 0.800000012));
(sc0c = (((((sde5.xy - 0.5) * 1.20000005) + (mul((sde6.xy - 0.5), transpose(sdd5)) * 0.5)) * _uuSuP) * sddd));
{
float2 sdf3 = f_suCamino(sdd3, float2(0.985000014, 0.173999995), 12.0);
float2 sdf4 = f_suCamino(sdd3, float2(-0.25999999, 0.966000021), 17.0);
float sdf5 = (smoothstep(0.349999994, 0.699999988, ((sdd7.x * 0.449999988) + (sdd8.y * 0.550000012))) * _uuSuJ.z);
float sdf6 = max((f_suRuedas(sdf3.x, 0.920000017, 0.25999999) * step(0.449999988, f_suH((sdf3.yy + 0.5)))), (f_suRuedas(sdf4.x, 0.920000017, 0.239999995) * step(0.620000005, f_suH((sdf4.yy + 3.5)))));
(sde3 *= (1.0 - (((sdf6 * sdf5) * 0.129999995) * lerp(0.600000024, 1.0, sdde))));
}
{
float2 sdf7 = floor((sdd3 / 3.4000001));
float2 sdf8 = frac((sdd3 / 3.4000001));
float2 sdf9 = (0.300000012 + (0.400000006 * vec2_ctor(f_suH((sdf7 + 1.0)), f_suH((sdf7 + 2.0)))));
float sdfa = f_suH(sdf7);
float sdfb = (0.0350000001 + (0.109999999 * f_suH((sdf7 + 4.0))));
float sdfc = (length(((sdf8 - sdf9) * vec2_ctor(1.0, (1.0 + (0.600000024 * sdfa))))) + ((sdd9.y - 0.5) * 0.0900000036));
float se3f = {0};
if ((sdfa < (0.200000003 * _uuSuJ.z)))
{
(se3f = (1.0 - smoothstep((sdfb * 0.449999988), sdfb, sdfc)));
}
else
{
(se3f = 0.0);
}
float sdfd = se3f;
(sde3 *= ((1.0 - ((0.270000011 * sdfd) * lerp(0.400000006, 1.0, sdde))) * (1.0 - ((sde8 * 0.100000001) * _uuSuJ.z))));
(sc0d -= ((sdfd * 0.280000001) + (sde8 * 0.119999997)));
}
(sdd0.xyz = ((sde2 * max(sde3, 0.119999997)) * f_paNube(_utSuR, sdd3, _uuNu)));
}
float sdfe = _uroughness;
(sdfe = clamp((sdfe + sc0d), 0.300000012, 1.0));
float sdff = _umetalness;
float3 se01 = normalize(_uvNormal);
float3 se02 = se01;
(se01 = normalize((se01 + mul(transpose(_uviewMatrix), vec4_ctor(sc0c.x, 0.0, sc0c.y, 0.0)).xyz)));
_sPhysicalMaterial_0 se03 = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(se03._udiffuseColor = sdd0.xyz);
(se03._udiffuseContribution = (sdd0.xyz * (1.0 - sdff)));
(se03._umetalness = sdff);
float3 se04 = max(abs(ddx(se02)), abs(ddy(se02)));
float se05 = max(max(se04.x, se04.y), se04.z);
(se03._uroughness = max(sdfe, 0.0450000018));
(se03._uroughness += se05);
(se03._uroughness = min(se03._uroughness, 1.0));
(se03._uspecularColor = float3(0.0399999991, 0.0399999991, 0.0399999991));
(se03._uspecularColorBlended = lerp(se03._uspecularColor, sdd0.xyz, sdff));
(se03._uspecularF90 = 1.0);
float3 se06 = (-_uvViewPosition);
float3 se07 = se01;
float3 se40 = {0, 0, 0};
if (_uisOrthographic)
{
(se40 = float3(0.0, 0.0, 1.0));
}
else
{
(se40 = normalize(_uvViewPosition));
}
float3 se08 = se40;
float3 se09 = {0.0, 0.0, 0.0};
float se0a = clamp(dot(se07, se08), 0.0, 1.0);
(se03._udfg = gl_texture2DLod(_udfgLUT, vec2_ctor(se03._uroughness, se0a), 0.0).xy);
float se0b = (se03._udfg.x + se03._udfg.y);
(se03._umultiScatteringCompensation = (1.0 + (se03._uspecularColorBlended * ((1.0 / se0b) - 1.0))));
_sIncidentLight_0 se0c = {0, 0, 0, 0, 0, 0, 0};
_sSunLight_0 se0d = {0, 0, 0, 0, 0, 0};
_sSunLightShadow_0 se0e = {0, 0, 0, 0, 0, 0};
(se0d = _usunLights[0]);
f_getSunLightInfo__sSunLight_0__sIncidentLight_0(se0d, se0c);
(se0e = _usunLightShadows[0]);
float se41 = {0};
FLATTEN if ((se0c._uvisible && _ureceiveShadow))
{
(se41 = f_getSunShadow__sSunLightShadow_0_int(_usunShadowMap[0], se0e, 0));
}
else
{
(se41 = 1.0);
}
(se0c._ucolor *= se41);
f_RE_Direct_Physical__sIncidentLight_0__sPhysicalMaterial_0__sReflectedLight_0(se0c, se06, se07, se08, se09, se03, sdd1);
float3 se0f = f_getAmbientLightIrradiance(_uambientLightColor);
(se0f += f_getHemisphereLightIrradiance__sHemisphereLight_0(_uhemisphereLights[0], se07));
float3 se10 = se07;
float3 se11 = f_getIndirectLightRadiance(reflect((-se08), se10), se10, se03._uroughness);
float3 se12 = {0.0, 0.0, 0.0};
(se0f += f_getIBLIrradiance(se07));
float3 se13 = f_getIBLRadiance(se08, se07, se03._uroughness);
(se11 += se13);
{
float se14 = {0.0};
float3 se15 = mul((vec4_ctor(se06, 1.0) - _uviewMatrix[3]), transpose(_uviewMatrix)).xyz;
float3 se16 = normalize(mul(vec4_ctor(se02, 0.0), transpose(_uviewMatrix)).xyz);
float3 se17 = normalize(mul(vec4_ctor(se07, 0.0), transpose(_uviewMatrix)).xyz);
float4 se18 = f_luDonde(se15, se16);
(sc8d = vec3_ctor(_uuLuz._us.x));
if ((se18.x > 0.5))
{
float4 se19 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(7, int_ctor(se18.x)), 0);
(sc8d = lerp(float3(1.0, 1.0, 1.0), _uuLuz._us.yzw, se19.x));
(sdd1._udirectDiffuse *= (1.0 - se19.y));
(sdd1._udirectSpecular *= (1.0 - se19.y));
int se1a = int_ctor(se18.x);
f_luLeer_int(se1a, se15, se16);
(se14 = gl_texture2DFetch(extractedSampler_1, ivec2_ctor_int_int(2, se1a), 0).w);
float3 se1b = f_luRecibe(se17);
float4 se1c = f_luMapa_float4(se18, se15, se16);
if ((se1c.w > 0.0))
{
(se1b = lerp(se1b, (se1c.xyz * clamp((se1b / max(f_luRecibe(se16), float3(9.99999975e-05, 9.99999975e-05, 9.99999975e-05))), float3(0.400000006, 0.400000006, 0.400000006), float3(1.79999995, 1.79999995, 1.79999995))), se1c.w));
float se42 = {0};
if ((se16.y > 0.899999976))
{
(se42 = 0.150000006);
}
else
{
(se42 = 0.5);
}
(sc8e = (1.0 - ((se42 * se1c.w) * se14)));
}
if ((se16.y < -0.899999976))
{
(se1b = (lerp(((sc89 * dot(se1b, float3(0.212599993, 0.715200007, 0.0722000003))) / max(dot(sc89, float3(0.212599993, 0.715200007, 0.0722000003)), 9.99999975e-06)), se1b, 0.5) * se19.w));
}
(se0f = lerp(se0f, (se1b * se19.z), se14));
float3 se1e = normalize(lerp(reflect((-se08), se07), se07, f_pow4(se03._uroughness)));
float se1f = {0.0};
(se11 = lerp(se11, (f_luRefleja_int(se1a, se15, normalize(mul(vec4_ctor(se1e, 0.0), transpose(_uviewMatrix)).xyz), se03._uroughness, se1f) * se19.z), se14));
}
bool se43 = (_uuLuz._uf1.w > 0.5);
if (se43)
{
(se43 = (se14 < 0.99000001));
}
if (se43)
{
(se0f += (f_luFarol(se15, se17) * (1.0 - se14)));
}
}
f_RE_IndirectDiffuse_Physical__sPhysicalMaterial_0__sReflectedLight_0(se0f, se06, se07, se08, se09, se03, sdd1);
f_RE_IndirectSpecular_Physical__sPhysicalMaterial_0__sReflectedLight_0(se11, se12, se06, se07, se08, se09, se03, sdd1);
float3 se20 = (sdd1._udirectDiffuse + sdd1._uindirectDiffuse);
float3 se21 = (sdd1._udirectSpecular + sdd1._uindirectSpecular);
float3 se22 = ((se20 + se21) + sdd2);
(sdd0.w = 1.0);
(out_pc_fragColor = vec4_ctor(se22, sdd0.w));
(out_pc_fragColor.xyz *= sc8d);
{
float3 se23 = (sdd1._uindirectDiffuse + (sdd1._uindirectSpecular * 0.600000024));
(out_pc_fragColor.w = lerp(1.0, (clamp((dot(se23, float3(0.212599993, 0.715200007, 0.0722000003)) / max(dot(se22, float3(0.212599993, 0.715200007, 0.0722000003)), 9.99999975e-05)), 0.0, 1.0) * sc8e), _uuLuz._um.w));
}
(out_pc_fragColor = f_linearToOutputTexel_float4(out_pc_fragColor));
float se25 = smoothstep(_ufogNear, _ufogFar, _uvFogDepth);
(out_pc_fragColor.xyz = lerp(out_pc_fragColor.xyz, (_ufogColor * sc8d), se25));
return generateOutput();
}

// INITIAL HLSL END



// FRAGMENT SHADER END
