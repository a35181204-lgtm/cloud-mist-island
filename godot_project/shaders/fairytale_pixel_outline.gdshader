shader_type canvas_item;

// Bright Fairytale 3D-to-Pixel Post-Process Shader (GL Compatibility safe for Godot 4.8)
uniform bool enable_pixel_fx = true;
uniform float color_levels : hint_range(8.0, 48.0) = 24.0;
uniform float edge_threshold : hint_range(0.05, 0.5) = 0.16;
uniform vec4 outline_color : source_color = vec4(0.15, 0.12, 0.21, 1.0);

float luma(vec3 c) {
	return dot(c, vec3(0.299, 0.587, 0.114));
}

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	if (!enable_pixel_fx) {
		COLOR = tex;
	} else {
		vec2 px = TEXTURE_PIXEL_SIZE;
		vec3 cL = texture(TEXTURE, UV + vec2(-px.x, 0.0)).rgb;
		vec3 cR = texture(TEXTURE, UV + vec2(px.x, 0.0)).rgb;
		vec3 cU = texture(TEXTURE, UV + vec2(0.0, -px.y)).rgb;
		vec3 cD = texture(TEXTURE, UV + vec2(0.0, px.y)).rgb;

		float lumC = luma(tex.rgb);
		float edge = max(
			max(abs(lumC - luma(cL)), abs(lumC - luma(cR))),
			max(abs(lumC - luma(cU)), abs(lumC - luma(cD)))
		);
		float outline = smoothstep(edge_threshold, edge_threshold + 0.14, edge);

		// Clean storybook palette quantization + warm sunlit saturation
		vec3 quant = floor(tex.rgb * color_levels + 0.5) / color_levels;
		float g = luma(quant);
		quant = mix(vec3(g), quant, 1.08);

		vec3 final_col = mix(quant, mix(outline_color.rgb, quant * 0.35, 0.4), outline * 0.58);
		COLOR = vec4(final_col, tex.a);
	}
}
