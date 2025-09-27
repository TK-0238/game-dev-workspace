extends Node2D

# Simple template logic: gently rotate the root node.
@export var rotation_speed: float = 15.0

func _process(delta: float) -> void:
    rotation += deg_to_rad(rotation_speed) * delta
