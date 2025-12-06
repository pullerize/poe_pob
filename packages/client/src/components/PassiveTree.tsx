import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import treeData from '../data/pob-tree.json';
import spriteMap from '../data/sprite-map.json';
import { useLanguage } from '../i18n/LanguageContext';

interface TreeNode {
  stats?: string[];
  icon?: string;
  connections?: { orbit: number; id: number }[];
  group: number;
  skill: number;
  orbitIndex: number;
  name: string;
  orbit: number;
  isKeystone?: boolean;
  isNotable?: boolean;
  isJewelSocket?: boolean;
  isMastery?: boolean;
  isOnlyImage?: boolean;
  ascendancyName?: string;
  classesStart?: string[];
}

interface TreeGroup {
  x: number;
  y: number;
  nodes: number[];
  orbits: number[];
}

interface TreeConstants {
  orbitRadii: number[];
  skillsPerOrbit: number[];
  orbitAnglesByOrbit: number[][];
}

interface AscendancyBackground {
  x: number;
  y: number;
  width: number;
  height: number;
  image: string;
}

interface Ascendancy {
  name: string;
  background?: AscendancyBackground;
}

interface TreeClass {
  name: string;
  ascendancies?: Ascendancy[];
}

interface SingleSprite {
  file: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SpriteInfo {
  normal?: SingleSprite;
  disabled?: SingleSprite;
}

interface PassiveTreeProps {
  allocatedNodes: number[];
  onNodeClick?: (nodeId: number) => void;
  selectedAscendancy?: string; // Name of selected ascendancy to show in center
}

// Get constants from tree data
const constants = (treeData as { constants: TreeConstants }).constants;
const ORBIT_RADII = constants.orbitRadii;
const ORBIT_ANGLES = constants.orbitAnglesByOrbit;

// Sprite map typed
const sprites = spriteMap as Record<string, SpriteInfo>;

export function PassiveTree({ allocatedNodes, onNodeClick, selectedAscendancy }: PassiveTreeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  // View state
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [initialized, setInitialized] = useState(false);
  const [loadedImages, setLoadedImages] = useState<Record<string, HTMLImageElement>>({});

  const nodes = treeData.nodes as Record<string, TreeNode>;
  const groups = treeData.groups as (TreeGroup | null)[];
  const classes = (treeData as { classes: TreeClass[] }).classes;
  const allocatedSet = useMemo(() => new Set(allocatedNodes), [allocatedNodes]);

  // Load sprite images
  useEffect(() => {
    const imagesToLoad = new Set<string>();

    // Collect all unique sprite files from nodes (both normal and disabled)
    Object.values(nodes).forEach(node => {
      if (node.icon && sprites[node.icon]) {
        const sprite = sprites[node.icon];
        if (sprite.normal) imagesToLoad.add(sprite.normal.file);
        if (sprite.disabled) imagesToLoad.add(sprite.disabled.file);
      }
    });

    // Add class portrait sprite
    imagesToLoad.add('ascendancy-background_1500_1500_BC7.png');

    // If no images to load, don't do anything
    if (imagesToLoad.size === 0) {
      return;
    }

    console.log(`Loading ${imagesToLoad.size} sprite sheets...`);
    const loaded: Record<string, HTMLImageElement> = {};
    let loadCount = 0;
    const total = imagesToLoad.size;

    imagesToLoad.forEach(file => {
      const img = new Image();
      img.onload = () => {
        loaded[file] = img;
        loadCount++;
        console.log(`Loaded: ${file} (${loadCount}/${total})`);
        if (loadCount === total) {
          setLoadedImages(loaded);
        }
      };
      img.onerror = (err) => {
        console.error(`Failed to load: ${file}`, err);
        loadCount++;
        if (loadCount === total) {
          setLoadedImages(loaded);
        }
      };
      img.src = `/tree-assets/${file}`;
    });
  }, [nodes]);

  // Calculate node position based on group and orbit
  // Note: node.group is 1-based (from Lua), but groups array is 0-based with null at [0]
  // So we use groups[node.group - 1] to get the correct group
  const getNodePosition = useCallback((node: TreeNode): { x: number; y: number } | null => {
    const group = groups[node.group - 1];
    if (!group) return null;

    const orbit = node.orbit;
    const orbitIndex = node.orbitIndex;
    const radius = ORBIT_RADII[orbit] || 0;

    if (radius === 0 || orbit === 0) {
      return { x: group.x, y: group.y };
    }

    const angles = ORBIT_ANGLES[orbit];
    if (!angles || orbitIndex >= angles.length) {
      return { x: group.x, y: group.y };
    }

    const angle = angles[orbitIndex];
    return {
      x: group.x + radius * Math.sin(angle),
      y: group.y - radius * Math.cos(angle),
    };
  }, [groups]);

  // Pre-calculate all node positions and bounds
  const { nodePositions, bounds, drawableNodes, ascendancyNodes } = useMemo(() => {
    const positions: Record<string, { x: number; y: number }> = {};
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    const drawable: [string, TreeNode][] = [];
    const ascendancy: [string, TreeNode][] = [];

    Object.entries(nodes).forEach(([nodeId, node]) => {
      // Skip mastery and image-only nodes
      if (node.isMastery || node.isOnlyImage) return;

      const pos = getNodePosition(node);
      if (!pos) return;

      positions[nodeId] = pos;

      // Separate ascendancy nodes from main tree
      if (node.ascendancyName) {
        ascendancy.push([nodeId, node]);
      } else {
        drawable.push([nodeId, node]);
      }

      if (pos.x < minX) minX = pos.x;
      if (pos.x > maxX) maxX = pos.x;
      if (pos.y < minY) minY = pos.y;
      if (pos.y > maxY) maxY = pos.y;
    });

    return {
      nodePositions: positions,
      bounds: { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY },
      drawableNodes: drawable,
      ascendancyNodes: ascendancy,
    };
  }, [nodes, getNodePosition]);

  // Calculate offset for selected ascendancy to move it to center
  const selectedAscendancyOffset = useMemo(() => {
    if (!selectedAscendancy) return null;
    for (const cls of classes) {
      if (!cls?.ascendancies) continue;
      for (const asc of cls.ascendancies) {
        if (asc.name === selectedAscendancy && asc.background) {
          return { x: -asc.background.x, y: -asc.background.y };
        }
      }
    }
    return null;
  }, [selectedAscendancy, classes]);

  // Initialize view to fit the tree
  useEffect(() => {
    if (initialized) return;
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Calculate scale to fit tree in view with padding
    const padding = 100;
    const scaleX = (rect.width - padding) / bounds.width;
    const scaleY = (rect.height - padding) / bounds.height;
    const fitScale = Math.min(scaleX, scaleY, 0.4); // Much bigger initial zoom

    // Center the tree
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    setScale(fitScale);
    setOffset({ x: -centerX * fitScale, y: -centerY * fitScale });
    setInitialized(true);
  }, [bounds, initialized, drawableNodes.length, ascendancyNodes.length]);

  // Draw the tree
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.scale(dpr, dpr);

    // Dark background
    ctx.fillStyle = '#0a0c10';
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Transform to center and apply pan/zoom
    ctx.save();
    ctx.translate(rect.width / 2 + offset.x, rect.height / 2 + offset.y);
    ctx.scale(scale, scale);

    // === Draw connections ===
    ctx.lineCap = 'round';

    // Helper to check if connection should be drawn (following PoB logic)
    const shouldDrawConnection = (node: TreeNode, connNode: TreeNode | undefined, nodeId: string, connId: string): boolean => {
      if (!connNode) return false;
      // Skip OnlyImage nodes
      if (node.isOnlyImage || connNode.isOnlyImage) return false;
      // Skip mastery nodes
      if (node.isMastery || connNode.isMastery) return false;
      // Skip if ascendancy names don't match
      if (node.ascendancyName !== connNode.ascendancyName) return false;
      // Skip self-connections
      if (nodeId === connId) return false;
      // Skip class start nodes
      if (node.classesStart || connNode.classesStart) return false;
      return true;
    };

    // Inactive connections - MUCH BRIGHTER
    drawableNodes.forEach(([nodeIdStr, node]) => {
      const pos = nodePositions[nodeIdStr];
      if (!pos) return;

      node.connections?.forEach((conn) => {
        const connIdStr = String(conn.id);
        const connNode = nodes[connIdStr];
        if (!shouldDrawConnection(node, connNode, nodeIdStr, connIdStr)) return;

        const connPos = nodePositions[connIdStr];
        if (!connPos) return;

        const nodeIdNum = parseInt(nodeIdStr, 10);
        const bothAllocated = allocatedSet.has(nodeIdNum) && allocatedSet.has(conn.id);
        if (bothAllocated) return; // Draw later

        ctx.strokeStyle = '#9a9ca8'; // Very bright gray
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(connPos.x, connPos.y);
        ctx.stroke();
      });
    });

    // Active connections (allocated path)
    drawableNodes.forEach(([nodeIdStr, node]) => {
      const nodeId = parseInt(nodeIdStr, 10);
      if (!allocatedSet.has(nodeId)) return;

      const pos = nodePositions[nodeIdStr];
      if (!pos) return;

      node.connections?.forEach((conn) => {
        if (!allocatedSet.has(conn.id)) return;

        const connIdStr = String(conn.id);
        const connNode = nodes[connIdStr];
        if (!shouldDrawConnection(node, connNode, nodeIdStr, connIdStr)) return;

        const connPos = nodePositions[connIdStr];
        if (!connPos) return;

        ctx.strokeStyle = '#e8c868'; // Bright gold
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(connPos.x, connPos.y);
        ctx.stroke();
      });
    });

    // === Draw ascendancy backgrounds ===
    const ascSprite = loadedImages['ascendancy-background_1500_1500_BC7.png'];
    if (ascSprite) {
      // Draw backgrounds for each ascendancy at their specified positions
      classes.forEach(cls => {
        if (!cls?.ascendancies) return;
        cls.ascendancies.forEach(asc => {
          if (!asc.background) return;

          const spriteKey = asc.background.image;
          const spriteInfo = sprites[spriteKey];
          if (!spriteInfo?.normal) return;

          const { x: sx, y: sy, width: sw, height: sh } = spriteInfo.normal;

          // Use the background position from the tree data
          let bgX = asc.background.x;
          let bgY = asc.background.y;
          const bgWidth = asc.background.width;
          const bgHeight = asc.background.height;

          // If this is the selected ascendancy, move to center
          if (asc.name === selectedAscendancy && selectedAscendancyOffset) {
            bgX = 0;
            bgY = 0;
          }

          ctx.save();
          ctx.globalAlpha = asc.name === selectedAscendancy ? 1.0 : 0.9;
          ctx.drawImage(
            ascSprite,
            sx, sy, sw, sh,
            bgX - bgWidth / 2,
            bgY - bgHeight / 2,
            bgWidth, bgHeight
          );
          ctx.restore();
        });
      });
    }

    // === Draw nodes ===
    drawableNodes.forEach(([nodeIdStr, node]) => {
      const nodeId = parseInt(nodeIdStr, 10);
      const pos = nodePositions[nodeIdStr];
      if (!pos) return;

      const isAllocated = allocatedSet.has(nodeId);
      const isHovered = hoveredNode === nodeId;

      // Determine node size - MUCH LARGER for better visibility
      let nodeSize: number;
      if (node.isKeystone) {
        nodeSize = 200;
      } else if (node.isNotable) {
        nodeSize = 140;
      } else if (node.isJewelSocket) {
        nodeSize = 150;
      } else {
        nodeSize = 70;
      }

      if (isHovered) {
        nodeSize *= 1.2;
      }

      // Try to draw icon from sprite
      const spriteEntry = node.icon ? sprites[node.icon] : null;
      // Pick normal for allocated, disabled for unallocated (fallback to normal if no disabled)
      const spriteInfo = spriteEntry ? (isAllocated ? spriteEntry.normal : (spriteEntry.disabled || spriteEntry.normal)) : null;
      const sprite = spriteInfo ? loadedImages[spriteInfo.file] : null;

      if (spriteInfo && sprite) {
        ctx.save();
        ctx.translate(pos.x, pos.y);

        // Draw node background circle
        const radius = nodeSize / 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
        ctx.fillStyle = isAllocated ? '#1a1510' : '#15151a';
        ctx.fill();

        // Draw border - VERY BRIGHT
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
        ctx.strokeStyle = isAllocated ? '#e8c868' : (isHovered ? '#ffffff' : '#9a9ca8');
        ctx.lineWidth = isHovered ? 4 : 3;
        ctx.stroke();

        // Draw icon from sprite with circular clipping
        const iconSize = nodeSize * 0.8;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, iconSize / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          sprite,
          spriteInfo.x, spriteInfo.y,
          spriteInfo.width, spriteInfo.height,
          -iconSize / 2, -iconSize / 2,
          iconSize, iconSize
        );
        ctx.restore();

        ctx.restore();
      } else {
        // Fallback: draw colored circle - VERY BRIGHT colors
        let fill: string;
        let stroke: string;
        let lineWidth: number;

        if (node.isKeystone) {
          lineWidth = 4;
          fill = isAllocated ? '#e8c868' : '#3a3c44';
          stroke = isAllocated ? '#fff0a0' : '#b09060'; // Very bright gold
        } else if (node.isNotable) {
          lineWidth = 3.5;
          fill = isAllocated ? '#e8c868' : '#3a3c44';
          stroke = isAllocated ? '#fff0a0' : '#a08a60'; // Very bright
        } else if (node.isJewelSocket) {
          lineWidth = 3.5;
          fill = isAllocated ? '#80a0e0' : '#3a3c48';
          stroke = '#90b0e0'; // Very bright blue
        } else {
          lineWidth = 3;
          fill = isAllocated ? '#e8c868' : '#3a3c44';
          stroke = isAllocated ? '#fff0a0' : '#8a8c96'; // Very bright gray
        }

        if (isHovered) {
          stroke = '#ffffff';
          lineWidth += 1;
        }

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    });

    // === Draw ascendancy connections ===
    ascendancyNodes.forEach(([nodeIdStr, node]) => {
      const origPos = nodePositions[nodeIdStr];
      if (!origPos) return;

      // Apply offset if this is the selected ascendancy
      const isSelected = node.ascendancyName === selectedAscendancy && selectedAscendancyOffset;
      const pos = isSelected
        ? { x: origPos.x + selectedAscendancyOffset!.x, y: origPos.y + selectedAscendancyOffset!.y }
        : origPos;

      node.connections?.forEach((conn) => {
        const connIdStr = String(conn.id);
        const connNode = nodes[connIdStr];
        if (!connNode) return;
        // Only draw connections within same ascendancy
        if (node.ascendancyName !== connNode.ascendancyName) return;
        if (connNode.isOnlyImage || connNode.isMastery) return;

        const origConnPos = nodePositions[connIdStr];
        if (!origConnPos) return;

        // Apply same offset to connected node
        const connPos = isSelected
          ? { x: origConnPos.x + selectedAscendancyOffset!.x, y: origConnPos.y + selectedAscendancyOffset!.y }
          : origConnPos;

        const nodeIdNum = parseInt(nodeIdStr, 10);
        const bothAllocated = allocatedSet.has(nodeIdNum) && allocatedSet.has(conn.id);

        ctx.strokeStyle = bothAllocated ? '#e8c868' : '#b0a0f0'; // Very bright purple
        ctx.lineWidth = bothAllocated ? 16 : 10;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(connPos.x, connPos.y);
        ctx.stroke();
      });
    });

    // === Draw ascendancy nodes ===
    ascendancyNodes.forEach(([nodeIdStr, node]) => {
      const nodeId = parseInt(nodeIdStr, 10);
      const origPos = nodePositions[nodeIdStr];
      if (!origPos) return;

      // Apply offset if this is the selected ascendancy
      const isSelected = node.ascendancyName === selectedAscendancy && selectedAscendancyOffset;
      const pos = isSelected
        ? { x: origPos.x + selectedAscendancyOffset!.x, y: origPos.y + selectedAscendancyOffset!.y }
        : origPos;

      const isAllocated = allocatedSet.has(nodeId);
      const isHovered = hoveredNode === nodeId;

      // Ascendancy nodes - MUCH LARGER for better visibility
      let nodeSize = node.isNotable ? 130 : 70;
      if (isHovered) nodeSize *= 1.2;

      // Try to draw icon from sprite
      const spriteEntry = node.icon ? sprites[node.icon] : null;
      const spriteInfo = spriteEntry ? (isAllocated ? spriteEntry.normal : (spriteEntry.disabled || spriteEntry.normal)) : null;
      const sprite = spriteInfo ? loadedImages[spriteInfo.file] : null;

      if (spriteInfo && sprite) {
        ctx.save();
        ctx.translate(pos.x, pos.y);

        // Draw node background
        const radius = nodeSize / 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
        ctx.fillStyle = isAllocated ? '#1a1510' : '#15151a';
        ctx.fill();

        // Draw border with ascendancy color (very bright purple)
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
        ctx.strokeStyle = isAllocated ? '#e8c868' : (isHovered ? '#ffffff' : '#c0b0ff');
        ctx.lineWidth = isHovered ? 4 : 3;
        ctx.stroke();

        // Draw icon with circular clipping
        const iconSize = nodeSize * 0.8;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, iconSize / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          sprite,
          spriteInfo.x, spriteInfo.y,
          spriteInfo.width, spriteInfo.height,
          -iconSize / 2, -iconSize / 2,
          iconSize, iconSize
        );
        ctx.restore();

        ctx.restore();
      } else {
        // Fallback - VERY BRIGHT colors
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = isAllocated ? '#e8c868' : '#3a3c44';
        ctx.fill();
        ctx.strokeStyle = isAllocated ? '#fff0a0' : '#c0b0ff';
        ctx.lineWidth = isHovered ? 4 : 3;
        ctx.stroke();
      }
    });

    ctx.restore();

    // UI overlay
    ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
    ctx.fillRect(10, 10, 280, 65);
    ctx.strokeStyle = '#333';
    ctx.strokeRect(10, 10, 280, 65);

    ctx.fillStyle = '#c9aa58';
    ctx.font = 'bold 13px system-ui';
    ctx.fillText(`${t('allocated')}: ${allocatedNodes.length} ${t('points')}`, 18, 30);

    ctx.fillStyle = '#777';
    ctx.font = '11px system-ui';
    ctx.fillText(`${t('zoom')}: ${(scale * 100).toFixed(1)}%`, 18, 47);
    ctx.fillText(`${t('scrollZoom')} | ${t('dragPan')}`, 18, 62);
  }, [scale, offset, allocatedNodes, allocatedSet, hoveredNode, nodes, nodePositions, drawableNodes, ascendancyNodes, loadedImages, selectedAscendancy, selectedAscendancyOffset, classes, t]);

  // Mouse wheel zoom
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const mouseX = e.clientX - rect.left - rect.width / 2;
    const mouseY = e.clientY - rect.top - rect.height / 2;

    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(Math.max(scale * zoomFactor, 0.003), 0.8);

    // Zoom toward mouse position
    const scaleChange = newScale / scale;
    setOffset({
      x: mouseX - (mouseX - offset.x) * scaleChange,
      y: mouseY - (mouseY - offset.y) * scaleChange,
    });
    setScale(newScale);
  }, [scale, offset]);

  // Mouse drag
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  }, [offset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    // Track mouse position for tooltip
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    if (isDragging) {
      setOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
      return;
    }

    // Hover detection
    const worldX = (e.clientX - rect.left - rect.width / 2 - offset.x) / scale;
    const worldY = (e.clientY - rect.top - rect.height / 2 - offset.y) / scale;

    let found: number | null = null;
    // Check main tree nodes
    for (const [nodeIdStr, node] of drawableNodes) {
      const pos = nodePositions[nodeIdStr];
      if (!pos) continue;

      const r = node.isKeystone ? 100 : node.isNotable ? 70 : node.isJewelSocket ? 75 : 35;
      const dx = pos.x - worldX;
      const dy = pos.y - worldY;

      if (dx * dx + dy * dy < r * r * 1.5) {
        found = parseInt(nodeIdStr, 10);
        break;
      }
    }
    // Check ascendancy nodes if not found in main tree
    if (found === null) {
      for (const [nodeIdStr, node] of ascendancyNodes) {
        const origPos = nodePositions[nodeIdStr];
        if (!origPos) continue;

        // Apply offset if this is the selected ascendancy
        const isSelected = node.ascendancyName === selectedAscendancy && selectedAscendancyOffset;
        const pos = isSelected
          ? { x: origPos.x + selectedAscendancyOffset!.x, y: origPos.y + selectedAscendancyOffset!.y }
          : origPos;

        const r = node.isNotable ? 65 : 35;
        const dx = pos.x - worldX;
        const dy = pos.y - worldY;

        if (dx * dx + dy * dy < r * r * 1.5) {
          found = parseInt(nodeIdStr, 10);
          break;
        }
      }
    }

    if (found !== hoveredNode) setHoveredNode(found);
  }, [isDragging, dragStart, offset, scale, drawableNodes, ascendancyNodes, nodePositions, hoveredNode, selectedAscendancy, selectedAscendancyOffset]);

  const handleMouseUp = useCallback(() => setIsDragging(false), []);

  const handleClick = useCallback(() => {
    if (hoveredNode !== null && onNodeClick) {
      onNodeClick(hoveredNode);
    }
  }, [hoveredNode, onNodeClick]);

  // Event listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  useEffect(() => { draw(); }, [draw]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  return (
    <div ref={containerRef} className="w-full h-full relative bg-[#0a0c10]">
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleClick}
      />
      {hoveredNode !== null && nodes[hoveredNode] && (
        <div
          className="absolute bg-[#12141a] border border-[#333] rounded p-3 max-w-xs shadow-lg pointer-events-none z-50"
          style={{
            left: mousePos.x + 15,
            top: mousePos.y + 15,
            transform: mousePos.x > window.innerWidth / 2 ? 'translateX(-100%)' : 'none'
          }}
        >
          <div className="text-[#c9aa58] font-semibold text-sm">{nodes[hoveredNode].name}</div>
          {nodes[hoveredNode].isKeystone && <div className="text-orange-400 text-xs">{t('keystone')}</div>}
          {nodes[hoveredNode].isNotable && <div className="text-blue-400 text-xs">{t('notable')}</div>}
          {nodes[hoveredNode].isJewelSocket && <div className="text-purple-400 text-xs">{t('jewelSocket')}</div>}
          {nodes[hoveredNode].stats?.length ? (
            <ul className="text-gray-400 text-xs mt-1 space-y-0.5">
              {nodes[hoveredNode].stats!.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
